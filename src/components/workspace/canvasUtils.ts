import {
  Archive,
  Box,
  Cloud,
  Cog,
  Database,
  Flame,
  Globe,
  HardDrive,
  Layers,
  Monitor,
  Network,
  Server,
  ShieldAlert,
  ShieldCheck,
  Webhook,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type {
  ArchComponentKind,
  CanvasNode,
  ConnectorRouting,
  PortSide,
} from '../../types/canvas';

export interface Point {
  x: number;
  y: number;
}

export function getPortPosition(node: CanvasNode, port: PortSide): Point {
  switch (port) {
    case 'top':
      return { x: node.x + node.width / 2, y: node.y };
    case 'right':
      return { x: node.x + node.width, y: node.y + node.height / 2 };
    case 'bottom':
      return { x: node.x + node.width / 2, y: node.y + node.height };
    case 'left':
      return { x: node.x, y: node.y + node.height / 2 };
  }
}

export function findClosestPort(node: CanvasNode, pt: Point): PortSide {
  const ports: PortSide[] = ['top', 'right', 'bottom', 'left'];
  let bestPort: PortSide = 'left';
  let bestDist = Infinity;
  for (const p of ports) {
    const pos = getPortPosition(node, p);
    const d = Math.hypot(pos.x - pt.x, pos.y - pt.y);
    if (d < bestDist) {
      bestDist = d;
      bestPort = p;
    }
  }
  return bestPort;
}

function portNormal(port: PortSide): Point {
  switch (port) {
    case 'top':
      return { x: 0, y: -1 };
    case 'right':
      return { x: 1, y: 0 };
    case 'bottom':
      return { x: 0, y: 1 };
    case 'left':
      return { x: -1, y: 0 };
  }
}

export function computeConnectorPath(
  source: Point,
  target: Point,
  sourcePort: PortSide,
  targetPort: PortSide,
  routing: ConnectorRouting,
): { d: string; midX: number; midY: number } {
  if (routing === 'straight') {
    return {
      d: `M ${source.x} ${source.y} L ${target.x} ${target.y}`,
      midX: (source.x + target.x) / 2,
      midY: (source.y + target.y) / 2,
    };
  }

  if (routing === 'orthogonal') {
    const isHorizontal = sourcePort === 'left' || sourcePort === 'right';
    if (isHorizontal) {
      const mx = (source.x + target.x) / 2;
      return {
        d: `M ${source.x} ${source.y} L ${mx} ${source.y} L ${mx} ${target.y} L ${target.x} ${target.y}`,
        midX: mx,
        midY: (source.y + target.y) / 2,
      };
    }
    const my = (source.y + target.y) / 2;
    return {
      d: `M ${source.x} ${source.y} L ${source.x} ${my} L ${target.x} ${my} L ${target.x} ${target.y}`,
      midX: (source.x + target.x) / 2,
      midY: my,
    };
  }

  // Smooth cubic Bezier curve
  const dist = Math.hypot(target.x - source.x, target.y - source.y);
  const offset = Math.min(140, Math.max(40, dist * 0.42));
  const sn = portNormal(sourcePort);
  const tn = portNormal(targetPort);

  const c1x = source.x + sn.x * offset;
  const c1y = source.y + sn.y * offset;
  const c2x = target.x + tn.x * offset;
  const c2y = target.y + tn.y * offset;

  // Evaluate cubic Bezier at t = 0.5
  const midX = 0.125 * (source.x + 3 * c1x + 3 * c2x + target.x);
  const midY = 0.125 * (source.y + 3 * c1y + 3 * c2y + target.y);

  return {
    d: `M ${source.x} ${source.y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${target.x} ${target.y}`,
    midX,
    midY,
  };
}

const ARCH_ICON_MAP: Record<ArchComponentKind, LucideIcon> = {
  client: Monitor,
  gateway: Webhook,
  'load-balancer': Network,
  service: Server,
  worker: Cog,
  serverless: Zap,
  'sql-db': Database,
  'nosql-db': HardDrive,
  cache: Flame,
  queue: Layers,
  storage: Archive,
  auth: ShieldCheck,
  firewall: ShieldAlert,
  cdn: Globe,
  'external-api': Cloud,
  'vpc-zone': Box,
};

export function getArchComponentIcon(kind: ArchComponentKind): LucideIcon {
  return ARCH_ICON_MAP[kind] ?? Server;
}
