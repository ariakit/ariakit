/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import * as ak from "@ariakit/react";
import { useEffect, useRef } from "react";

type Shape = "check" | "switch" | "radio" | "pill" | "plus";

interface Piece {
  shape: Shape;
  color: string;
  size: number;
  x: number;
  y: number;
  speedX: number;
  speedY: number;
  angle: number;
  spin: number;
  flip: number;
  flipSpeed: number;
}

export interface ConfettiProps {
  /** The place that it comes from, as a part of the screen. */
  from: { x: number; y: number };
}

const shapes: Shape[] = ["check", "switch", "radio", "pill", "plus"];

const PIECES = 150;

function drawPiece(context: CanvasRenderingContext2D, piece: Piece) {
  const { size, color, shape } = piece;
  const half = size / 2;
  context.fillStyle = color;
  context.strokeStyle = color;
  context.lineWidth = size * 0.16;
  context.lineCap = "round";
  context.lineJoin = "round";
  if (shape === "plus") {
    context.lineWidth = size * 0.26;
    context.beginPath();
    context.moveTo(-half, 0);
    context.lineTo(half, 0);
    context.moveTo(0, -half);
    context.lineTo(0, half);
    context.stroke();
    return;
  }
  if (shape === "pill") {
    context.beginPath();
    context.roundRect(-size * 0.7, -size * 0.2, size * 1.4, size * 0.4, size);
    context.fill();
    return;
  }
  if (shape === "radio") {
    context.beginPath();
    context.arc(0, 0, half, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "white";
    context.beginPath();
    context.arc(0, 0, half * 0.4, 0, Math.PI * 2);
    context.fill();
    return;
  }
  if (shape === "switch") {
    context.beginPath();
    context.roundRect(-size * 0.8, -half * 0.9, size * 1.6, size * 0.9, size);
    context.fill();
    context.fillStyle = "white";
    context.beginPath();
    context.arc(size * 0.36, 0, half * 0.62, 0, Math.PI * 2);
    context.fill();
    return;
  }
  context.beginPath();
  context.roundRect(-half, -half, size, size, size * 0.26);
  context.fill();
  context.strokeStyle = "white";
  context.beginPath();
  context.moveTo(-size * 0.22, size * 0.02);
  context.lineTo(-size * 0.06, size * 0.2);
  context.lineTo(size * 0.24, -size * 0.18);
  context.stroke();
}

function random(min: number, max: number) {
  return min + Math.random() * (max - min);
}

/**
 * Confetti made of tiny controls: checks, radios, and switches. It shows once,
 * and not for a person who prefers reduced motion.
 */
export function Confetti(props: ConfettiProps) {
  // The portal renders later, so the canvas has its own effect.
  return (
    <ak.Portal>
      <ConfettiCanvas {...props} />
    </ak.Portal>
  );
}

function ConfettiCanvas({ from: { x, y } }: ConfettiProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas) return;
    if (!context) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ratio = Math.min(window.devicePixelRatio, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    const style = getComputedStyle(document.documentElement);
    const colors = [
      style.getPropertyValue("--color-brand"),
      "oklch(74% 0.13 235)",
      "oklch(82% 0.15 85)",
      "oklch(70% 0.19 354)",
      "oklch(74% 0.15 160)",
    ];
    const pieces = Array.from({ length: PIECES }, (_, index): Piece => {
      const base = {
        shape: shapes[index % shapes.length] ?? "check",
        color: colors[index % colors.length] ?? "blue",
        size: random(9, 19),
        angle: random(0, Math.PI * 2),
        spin: random(-5, 5),
        flip: random(0, Math.PI * 2),
        flipSpeed: random(2, 8),
      };
      const angle = random(-Math.PI * 0.96, -Math.PI * 0.04);
      const speed = random(250, 1050);
      return {
        ...base,
        x: width * x,
        y: height * y,
        speedX: Math.cos(angle) * speed,
        speedY: Math.sin(angle) * speed,
      };
    });
    let last = performance.now();
    let frame = 0;
    const tick = (time: number) => {
      const seconds = Math.min((time - last) / 1000, 0.04);
      last = time;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      let visible = false;
      for (const piece of pieces) {
        piece.speedY += 780 * seconds;
        // Air slows a piece, so it floats down in the end.
        const drag = 1.9;
        piece.speedX *= 1 - drag * seconds;
        piece.speedY *= 1 - drag * seconds;
        piece.x += piece.speedX * seconds + Math.sin(piece.flip) * 0.5;
        piece.y += piece.speedY * seconds;
        piece.angle += piece.spin * seconds;
        piece.flip += piece.flipSpeed * seconds;
        if (piece.y > height + 40) continue;
        visible = true;
        context.save();
        context.translate(piece.x, piece.y);
        context.rotate(piece.angle);
        context.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(piece.flip)));
        drawPiece(context, piece);
        context.restore();
      }
      if (visible) {
        frame = requestAnimationFrame(tick);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [x, y]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed inset-0 z-30 h-dvh w-dvw"
    />
  );
}
