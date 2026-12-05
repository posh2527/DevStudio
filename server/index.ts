import { randomBytes, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import cors from 'cors';
import express from 'express';
import session, { Store } from 'express-session';
import { authRouter } from './auth';
import { attachCollaborationWebSocket } from './collab';
import { createYjsSyncServer } from './yjsSync';
import {
  decryptToken,
  decodeBlob,
  encryptToken,
  githubRequest,
  languageForPath,
  shouldSkipFile,
  type GitHubRepository,
} from './github';
import { prisma } from './prisma';
import { projectRouter } from './projects';
import { workspaceRouter } from './workspaces';
import { seedDefaultUser } from '../prisma/seed';

const app = express();
const port = Number(process.env.PORT ?? 8080);
const isProduction = process.env.NODE_ENV === 'production';
const sessionSecret =
  process.env.SESSION_SECRET ??
  (isProduction ? '' : 'dev-only-change-this-session-secret-before-deploying');

if (sessionSecret.length < 32) {
  throw new Error('Set SESSION_SECRET to at least 32 characters.');
}
if (isProduction && !process.env.GITHUB_TOKEN_ENCRYPTION_KEY) {
  throw new Error('Set GITHUB_TOKEN_ENCRYPTION_KEY in production.');
}

function isOriginAllowed(origin: string | undefined): boolean {
  const configuredOrigin = (process.env.APP_URL ?? 'http://localhost:5173').replace(/\/+$/, '');
  return Boolean(
    !origin ||
      origin === configuredOrigin ||
      origin.startsWith('http://localhost:') ||
      origin.startsWith('http://127.0.0.1:') ||
      origin.startsWith('http://192.168.') ||
      origin.startsWith('http://10.') ||
      origin.startsWith('http://172.') ||
      origin.endsWith('.vercel.app'),
  );
}

app.set('trust proxy', 1);
app.use(
  cors({
    origin: (origin, cb) => {
      if (isOriginAllowed(origin)) {
        cb(null, true);
        return;
      }
      cb(new Error('CORS blocked'));
    },
    credentials: true,
  }),
);
app.use(express.json({ limit: '2mb' }));

class PrismaSessionStore extends Store {
  get(
    sid: string,
    callback: (error: unknown, session?: session.SessionData | null) => void,
  ) {
    void prisma.webSession
      .findUnique({ where: { id: sid } })
      .then((record) =>
        callback(
          null,
          record && record.expiresAt > new Date()
            ? (JSON.parse(record.data) as session.SessionData)
            : null,
        ),
      )
      .catch(callback);
  }

  set(
    sid: string,
    value: session.SessionData,
    callback?: (error?: unknown) => void,
  ) {
    const expiresAt = value.cookie.expires
      ? new Date(value.cookie.expires)
      : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    void prisma.webSession
      .upsert({
        where: { id: sid },
        create: { id: sid, data: JSON.stringify(value), expiresAt },
        update: { data: JSON.stringify(value), expiresAt },
      })
      .then(() => callback?.())
      .catch((error: unknown) => callback?.(error));
  }

  destroy(sid: string, callback?: (error?: unknown) => void) {
    void prisma.webSession
      .deleteMany({ where: { id: sid } })
      .then(() => callback?.())
      .catch((error: unknown) => callback?.(error));
  }

  touch(
    sid: string,
    value: session.SessionData,
    callback?: (error?: unknown) => void,
  ) {
    const expiresAt = value.cookie.expires
      ? new Date(value.cookie.expires)
      : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    void prisma.webSession
      .updateMany({ where: { id: sid }, data: { expiresAt } })
      .then(() => callback?.())
      .catch((error: unknown) => callback?.(error));
  }
}

app.use(
  session({
    name: 'devstudio.sid',
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    store: new PrismaSessionStore(),
    cookie: {
      httpOnly: true,
      sameSite: isProduction ? 'none' : 'lax',
      secure: isProduction,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    },
  }),
);

// ---------------------------------------------------------------------------
// Core DevStudio Routes: Auth, Workspaces, Projects, Boards, Tasks, Comments
// ---------------------------------------------------------------------------
app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', authRouter);
app.use('/api', workspaceRouter);
app.use('/api', projectRouter);

// ---------------------------------------------------------------------------
// GitHub OAuth & Repository Import Routes (preserved)
// ---------------------------------------------------------------------------
function tokenEncryptionConfigured(): boolean {
  const key = process.env.GITHUB_TOKEN_ENCRYPTION_KEY ?? process.env.SESSION_SECRET;
  return Boolean(key && key.length >= 32);
}

function requireSessionId(req: express.Request): string {
  if (!req.sessionID) throw new Error('Session is unavailable. Refresh and try again.');
  return req.sessionID;
}

async function getAccessToken(req: express.Request): Promise<string> {
  const connection = await prisma.gitHubConnection.findUnique({
    where: { sessionId: requireSessionId(req) },
  });
  if (!connection) throw new Error('Connect your GitHub account to continue.');
  return decryptToken(connection);
}

function gitHubError(res: express.Response, error: unknown) {
  const message = error instanceof Error ? error.message : 'GitHub request failed.';
  const status =
    message.startsWith('Connect your GitHub') ||
    message.startsWith('GitHub connection expired')
      ? 401
      : 400;
  res.status(status).json({ error: message });
}

app.get('/api/github/auth', (req, res) => {
  if (!process.env.GITHUB_CLIENT_ID || !process.env.GITHUB_CLIENT_SECRET) {
    res.status(503).json({
      error: 'GitHub OAuth is not configured. Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET.',
    });
    return;
  }
  req.session.githubOAuthState = randomBytes(24).toString('hex');
  const redirectUri =
    process.env.GITHUB_CALLBACK_URL ??
    `http://localhost:${port}/api/github/callback`;
  const params = new URLSearchParams({
    client_id: process.env.GITHUB_CLIENT_ID,
    redirect_uri: redirectUri,
    scope: 'repo read:user',
    state: req.session.githubOAuthState,
  });
  res.redirect(`https://github.com/login/oauth/authorize?${params}`);
});

app.get('/api/github/callback', async (req, res) => {
  try {
    const code = String(req.query.code ?? '');
    const state = String(req.query.state ?? '');
    const expectedState = req.session.githubOAuthState ?? '';
    const stateMatches =
      state.length === expectedState.length &&
      state.length > 0 &&
      timingSafeEqual(Buffer.from(state), Buffer.from(expectedState));
    delete req.session.githubOAuthState;
    if (!code || !stateMatches) {
      throw new Error('GitHub authorization could not be verified. Please reconnect.');
    }
    if (!tokenEncryptionConfigured()) {
      throw new Error('Set SESSION_SECRET to at least 32 characters before connecting GitHub.');
    }
    const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: process.env.GITHUB_CLIENT_ID,
        client_secret: process.env.GITHUB_CLIENT_SECRET,
        code,
      }),
    });
    const tokenData = (await tokenResponse.json()) as {
      access_token?: string;
      error_description?: string;
    };
    if (!tokenData.access_token) {
      throw new Error(tokenData.error_description ?? 'GitHub did not return an access token.');
    }
    const token = tokenData.access_token;
    const viewer = await githubRequest<{ login: string }>('/user', token);
    const encrypted = encryptToken(token);
    await prisma.gitHubConnection.upsert({
      where: { sessionId: requireSessionId(req) },
      create: {
        sessionId: requireSessionId(req),
        githubLogin: viewer.login,
        ...encrypted,
      },
      update: { githubLogin: viewer.login, ...encrypted },
    });
    res.redirect(
      `${process.env.APP_URL ?? 'http://localhost:5173'}/workspace/github-connected`,
    );
  } catch (error) {
    res.redirect(
      `${process.env.APP_URL ?? 'http://localhost:5173'}/?github_error=${encodeURIComponent(
        error instanceof Error ? error.message : 'GitHub connection failed.',
      )}`,
    );
  }
});

app.get('/api/github/status', async (req, res) => {
  const connection = await prisma.gitHubConnection.findUnique({
    where: { sessionId: requireSessionId(req) },
  });
  res.json({
    connected: Boolean(connection),
    login: connection?.githubLogin ?? null,
  });
});

app.post('/api/github/disconnect', async (req, res) => {
  await prisma.gitHubConnection.deleteMany({
    where: { sessionId: requireSessionId(req) },
  });
  res.json({ connected: false });
});

app.get('/api/github/repos', async (req, res) => {
  try {
    const token = await getAccessToken(req);
    const query = String(req.query.search ?? '').trim().toLowerCase();
    const repositories = await githubRequest<GitHubRepository[]>(
      '/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator,organization_member',
      token,
    );
    res.json(
      repositories.filter(
        (repo) =>
          !query ||
          repo.full_name.toLowerCase().includes(query) ||
          repo.description?.toLowerCase().includes(query),
      ),
    );
  } catch (error) {
    gitHubError(res, error);
  }
});

app.get('/api/github/repos/:owner/:repo/branches', async (req, res) => {
  try {
    const token = await getAccessToken(req);
    const { owner, repo } = req.params;
    const branches = await githubRequest<
      Array<{ name: string; commit: { sha: string } }>
    >(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/branches?per_page=100`,
      token,
    );
    res.json(branches);
  } catch (error) {
    gitHubError(res, error);
  }
});

app.get('/api/github/files', async (req, res) => {
  try {
    const projectId = String(req.query.projectId ?? '');
    if (!projectId) throw new Error('Project ID is required.');
    const files = await prisma.projectFile.findMany({
      where: { projectId },
      select: { path: true, language: true, sha: true, updatedAt: true },
    });
    const latestImport = await prisma.gitHubImport.findFirst({
      where: { projectId },
      orderBy: { updatedAt: 'desc' },
    });
    res.json({ files, commitSha: latestImport?.commitSha ?? null });
  } catch (error) {
    gitHubError(res, error);
  }
});

app.post('/api/github/import', async (req, res) => {
  try {
    const { owner, repo, branch, projectId, pullLatest } = req.body as {
      owner?: string;
      repo?: string;
      branch?: string;
      projectId?: string;
      pullLatest?: boolean;
    };
    if (!owner || !repo || !branch || !projectId) {
      throw new Error('Owner, repo, branch, and projectId are required.');
    }
    const token = await getAccessToken(req);
    const repositoryPath = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
    const commit = await githubRequest<{ sha: string }>(
      `${repositoryPath}/commits/${encodeURIComponent(branch)}`,
      token,
    );
    const treeResponse = await githubRequest<{
      sha: string;
      tree: Array<{
        path: string;
        type: string;
        sha: string;
        size?: number;
        url: string;
      }>;
      truncated: boolean;
    }>(`${repositoryPath}/git/trees/${commit.sha}?recursive=1`, token);
    if (treeResponse.truncated) {
      throw new Error(
        'This repository tree is too large for a single import. Try a smaller repository.',
      );
    }
    if (pullLatest) {
      const trackedImport = await prisma.gitHubImport.findUnique({
        where: {
          projectId_owner_repo_branch: { projectId, owner, repo, branch },
        },
      });
      if (!trackedImport) {
        throw new Error('Import this branch before pulling its latest changes.');
      }
      if (trackedImport.commitSha === commit.sha) {
        res.json({
          imported: 0,
          skipped: 0,
          commitSha: commit.sha,
          message: 'Already up to date.',
        });
        return;
      }
    }
    const candidates = treeResponse.tree.filter(
      (item) => item.type === 'blob' && !shouldSkipFile(item.path, item.size ?? 0),
    );
    let imported = 0;
    let skipped =
      treeResponse.tree.filter((item) => item.type === 'blob').length -
      candidates.length;
    for (const item of candidates) {
      const existing = await prisma.projectFile.findUnique({
        where: { projectId_path: { projectId, path: item.path } },
        select: { sha: true },
      });
      if (existing?.sha === item.sha) {
        await prisma.projectFile.update({
          where: { projectId_path: { projectId, path: item.path } },
          data: { sourceOwner: owner, sourceRepo: repo, sourceBranch: branch },
        });
        continue;
      }
      const blob = await githubRequest<{
        content: string;
        encoding: string;
        size: number;
      }>(`${repositoryPath}/git/blobs/${item.sha}`, token);
      if (blob.size > 1024 * 1024 || blob.encoding !== 'base64') {
        skipped++;
        continue;
      }
      const content = decodeBlob(blob.content);
      if (content === null) {
        skipped++;
        continue;
      }
      await prisma.projectFile.upsert({
        where: { projectId_path: { projectId, path: item.path } },
        create: {
          projectId,
          path: item.path,
          content,
          sha: item.sha,
          language: languageForPath(item.path),
          sourceOwner: owner,
          sourceRepo: repo,
          sourceBranch: branch,
        },
        update: {
          content,
          sha: item.sha,
          language: languageForPath(item.path),
          sourceOwner: owner,
          sourceRepo: repo,
          sourceBranch: branch,
        },
      });
      imported++;
    }
    await prisma.gitHubImport.upsert({
      where: {
        projectId_owner_repo_branch: { projectId, owner, repo, branch },
      },
      create: { projectId, owner, repo, branch, commitSha: commit.sha },
      update: { commitSha: commit.sha },
    });
    res.json({
      imported,
      skipped,
      commitSha: commit.sha,
      message: `Imported ${imported} changed file${imported === 1 ? '' : 's'}${
        skipped ? `; skipped ${skipped} file${skipped === 1 ? '' : 's'}` : ''
      }.`,
    });
  } catch (error) {
    gitHubError(res, error);
  }
});

// JSON 404 fallback for unmatched /api routes
app.use('/api', (_req, res) => {
  res.status(404).json({ success: false, message: 'API endpoint not found.' });
});

const httpServer = createServer(app);
const collabWss = attachCollaborationWebSocket(httpServer);
const yjsWss = createYjsSyncServer();

httpServer.on('upgrade', (req, socket, head) => {
  if (!isOriginAllowed(req.headers.origin)) {
    socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
    socket.destroy();
    return;
  }

  const pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
  if (pathname === '/ws/collab') {
    collabWss.handleUpgrade(req, socket, head, (ws) => {
      collabWss.emit('connection', ws, req);
    });
    return;
  }

  if (pathname === '/yjs' || pathname.startsWith('/yjs/')) {
    yjsWss.handleUpgrade(req, socket, head, (ws) => {
      yjsWss.emit('connection', ws, req);
    });
    return;
  }

  socket.destroy();
});

void seedDefaultUser(prisma)
  .then(() => {
    httpServer.listen(port, () => {
      console.log(`DevStudio API listening on http://localhost:${port}`);
    });
  })
  .catch((err) => {
    console.error('Failed to seed default data:', err);
    process.exit(1);
  });
