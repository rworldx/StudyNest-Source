import React, { useEffect, useRef } from 'react';

interface VoiceWaveformProps {
  analyserRef: React.RefObject<AnalyserNode | null>;
  isRecording: boolean;
}

const BAR_GAP = 1.5;
const MIN_HEIGHT = 3;
const MAX_HEIGHT = 28;

const VoiceWaveform: React.FC<VoiceWaveformProps> = ({ analyserRef, isRecording }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    if (!isRecording) {
      cancelAnimationFrame(rafRef.current);
      return;
    }

    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;

    // Responsive: fit canvas to container width
    const containerWidth = container.clientWidth;
    const barWidth = containerWidth < 100 ? 2 : 2.5;
    const barCount = Math.max(8, Math.floor(containerWidth / (barWidth + BAR_GAP)));

    canvas.width = containerWidth * dpr;
    canvas.height = MAX_HEIGHT * dpr;
    canvas.style.width = `${containerWidth}px`;
    canvas.style.height = `${MAX_HEIGHT}px`;
    ctx.scale(dpr, dpr);

    const dataArray = new Uint8Array(analyserRef.current?.frequencyBinCount || 128);

    const draw = () => {
      rafRef.current = requestAnimationFrame(draw);

      const analyser = analyserRef.current;
      if (analyser) {
        analyser.getByteFrequencyData(dataArray);
      }

      ctx.clearRect(0, 0, containerWidth, MAX_HEIGHT);

      const step = Math.max(1, Math.floor(dataArray.length / barCount));
      const totalBarsWidth = barCount * (barWidth + BAR_GAP) - BAR_GAP;
      const offsetX = Math.max(0, (containerWidth - totalBarsWidth) / 2);

      for (let i = 0; i < barCount; i++) {
        const idx = Math.min(i * step, dataArray.length - 1);
        const value = dataArray[idx] / 255;
        const barHeight = MIN_HEIGHT + value * (MAX_HEIGHT - MIN_HEIGHT);

        const x = offsetX + i * (barWidth + BAR_GAP);
        const y = (MAX_HEIGHT - barHeight) / 2;

        const intensity = 0.4 + value * 0.6;
        ctx.fillStyle = `rgba(139, 92, 60, ${intensity})`;
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(x, y, barWidth, barHeight, barWidth / 2);
        } else {
          ctx.rect(x, y, barWidth, barHeight);
        }
        ctx.fill();
      }
    };

    draw();

    return () => cancelAnimationFrame(rafRef.current);
  }, [isRecording, analyserRef]);

  return (
    <div ref={containerRef} className="flex-1 min-w-0 h-7">
      <canvas ref={canvasRef} className="block w-full" />
    </div>
  );
};

export default VoiceWaveform;
