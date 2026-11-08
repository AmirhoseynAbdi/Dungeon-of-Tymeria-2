
import React from 'react';
import { motion, useTransform } from 'framer-motion';

interface BackgroundLayersProps {
    x: any;
    y: any;
}

export const BackgroundLayers: React.FC<BackgroundLayersProps> = ({ x, y }) => {
  const opacityRight = useTransform(x, [0, 150], [0, 0.8]); // Green
  const opacityLeft = useTransform(x, [-150, 0], [0.8, 0]); // Red
  const opacityUp = useTransform(y, [-150, 0], [0.8, 0]); // Blue
  const opacityDown = useTransform(y, [0, 150], [0, 0.8]); // Purple

  return (
    <>
      <motion.div className="absolute inset-0 z-0 bg-green-900 mix-blend-overlay" style={{ opacity: opacityRight }} />
      <motion.div className="absolute inset-0 z-0 bg-red-900 mix-blend-overlay" style={{ opacity: opacityLeft }} />
      <motion.div className="absolute inset-0 z-0 bg-blue-900 mix-blend-overlay" style={{ opacity: opacityUp }} />
      <motion.div className="absolute inset-0 z-0 bg-purple-900 mix-blend-overlay" style={{ opacity: opacityDown }} />
    </>
  );
};
