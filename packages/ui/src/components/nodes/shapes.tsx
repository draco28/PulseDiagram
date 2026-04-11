/**
 * Inline SVG shape renderers for custom nodes.
 *
 * Each shape is a full-bleed SVG that fills the parent `<div>` and takes
 * the node's fill color. Text content (label, sublabel, annotations) is
 * overlaid via HTML, not drawn inside the SVG — that way native browser
 * text rendering and CSS handle wrapping.
 */

import type { ReactElement } from 'react';
import type { NodeShape } from '@pulse-diagram/core';

export interface ShapeProps {
  readonly width: number;
  readonly height: number;
  readonly fill: string;
}

export function Shape({
  shape,
  width,
  height,
  fill,
}: ShapeProps & { readonly shape: NodeShape }): ReactElement {
  switch (shape) {
    case 'box':
      return <BoxShape width={width} height={height} fill={fill} />;
    case 'pill':
      return <PillShape width={width} height={height} fill={fill} />;
    case 'circle':
      return <CircleShape width={width} height={height} fill={fill} />;
    case 'diamond':
      return <DiamondShape width={width} height={height} fill={fill} />;
    case 'hexagon':
      return <HexagonShape width={width} height={height} fill={fill} />;
    case 'cylinder':
      return <CylinderShape width={width} height={height} fill={fill} />;
  }
}

function BoxShape({ width, height, fill }: ShapeProps): ReactElement {
  return (
    <svg
      data-shape="box"
      width="100%"
      height="100%"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
    >
      <rect x={0} y={0} width={width} height={height} rx={8} ry={8} fill={fill} />
    </svg>
  );
}

function PillShape({ width, height, fill }: ShapeProps): ReactElement {
  return (
    <svg
      data-shape="pill"
      width="100%"
      height="100%"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
    >
      <rect x={0} y={0} width={width} height={height} rx={height / 2} ry={height / 2} fill={fill} />
    </svg>
  );
}

function CircleShape({ width, height, fill }: ShapeProps): ReactElement {
  const radius = Math.min(width, height) / 2;
  return (
    <svg
      data-shape="circle"
      width="100%"
      height="100%"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
    >
      <ellipse cx={width / 2} cy={height / 2} rx={radius} ry={radius} fill={fill} />
    </svg>
  );
}

function DiamondShape({ width, height, fill }: ShapeProps): ReactElement {
  const cx = width / 2;
  const cy = height / 2;
  const points = `${cx},0 ${width},${cy} ${cx},${height} 0,${cy}`;
  return (
    <svg
      data-shape="diamond"
      width="100%"
      height="100%"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
    >
      <polygon points={points} fill={fill} />
    </svg>
  );
}

function HexagonShape({ width, height, fill }: ShapeProps): ReactElement {
  const inset = height / 2;
  const cy = height / 2;
  const points = [
    `${inset},0`,
    `${width - inset},0`,
    `${width},${cy}`,
    `${width - inset},${height}`,
    `${inset},${height}`,
    `0,${cy}`,
  ].join(' ');
  return (
    <svg
      data-shape="hexagon"
      width="100%"
      height="100%"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
    >
      <polygon points={points} fill={fill} />
    </svg>
  );
}

function CylinderShape({ width, height, fill }: ShapeProps): ReactElement {
  const ellipseRy = Math.min(10, height * 0.15);
  return (
    <svg
      data-shape="cylinder"
      width="100%"
      height="100%"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
    >
      <ellipse cx={width / 2} cy={ellipseRy} rx={width / 2} ry={ellipseRy} fill={fill} />
      <rect x={0} y={ellipseRy} width={width} height={height - ellipseRy * 2} fill={fill} />
      <ellipse
        cx={width / 2}
        cy={height - ellipseRy}
        rx={width / 2}
        ry={ellipseRy}
        fill={fill}
        fillOpacity={0.88}
      />
    </svg>
  );
}
