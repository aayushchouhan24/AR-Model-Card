import { motion } from 'framer-motion';
import { useARStore } from '../../stores/ar.store';

export default function ARLoadingOverlay() {
  const { loadingProgress } = useARStore();

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-dark-900/95 backdrop-blur-xl"
    >
      {/* Animated rings */}
      <div className="relative w-24 h-24 mb-8">
        <div className="absolute inset-0 rounded-full border-2 border-accent-500/30 animate-spin-slow" />
        <div
          className="absolute inset-2 rounded-full border-2 border-t-accent-400 border-r-transparent border-b-transparent border-l-transparent animate-spin"
          style={{ animationDuration: '1.5s' }}
        />
        <div
          className="absolute inset-4 rounded-full border-2 border-accent-300/40 animate-spin-slow"
          style={{ animationDirection: 'reverse' }}
        />
        <div className="absolute inset-0 flex items-center justify-center">
          <svg className="w-8 h-8 text-accent-400" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
          </svg>
        </div>
      </div>

      <h2 className="text-xl font-semibold text-white mb-2">Initializing AR</h2>
      <p className="text-gray-400 text-sm mb-6">Setting up camera and loading targets...</p>

      {/* Progress bar */}
      <div className="w-64 h-1.5 bg-dark-600 rounded-full overflow-hidden">
        <motion.div
          className="h-full bg-gradient-to-r from-accent-500 to-accent-400 rounded-full"
          initial={{ width: '0%' }}
          animate={{ width: `${Math.max(loadingProgress, 10)}%` }}
          transition={{ duration: 0.3 }}
        />
      </div>

      <p className="text-gray-500 text-xs mt-3">
        {loadingProgress > 0 ? `${loadingProgress}%` : 'Preparing...'}
      </p>
    </motion.div>
  );
}
