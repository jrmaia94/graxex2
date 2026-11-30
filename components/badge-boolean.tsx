import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';

const SIZE = {
  "sm": "w-5 h-5",
  "md": "w-7 h-7",
  "lg": "w-10 h-10"
}

const SIZEICON = {
  "sm": "w-3 h-3",
  "md": "w-5 h-5",
  "lg": "w-8 h-8"
}

type StatusType = 'loading' | 'success' | 'failure';

interface StatusBadgeProps {
  status: Promise<StatusType>
  size?: keyof typeof SIZE
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = "md" }) => {
  // Começa sempre como falso (false)
  const [currentStatus, setCurrentStatus] = useState<StatusType>('loading');

  useEffect(() => {
    setCurrentStatus("loading")
    status.then(res => setCurrentStatus(res));
  }, [status]);

  return (
    <div className={cn("flex items-center justify-center")}>
      <AnimatePresence mode="wait">
        {currentStatus === 'loading' && (
          // BADGE DE LOADING (AZUL / CINZA COM SPINNER)
          <motion.div
            key="loading"
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 25 }}
            className={cn("flex items-center justify-center rounded-full bg-slate-100 text-yellow-600 shadow-md", SIZE[size])}
          >
            <motion.svg
              className={SIZEICON[size]}
              fill="none"
              viewBox="0 0 24 24"
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              ></circle>
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              ></path>
            </motion.svg>
          </motion.div>
        )}
        {currentStatus === "success" && (
          // BADGE DE CHECKED (VERDE)
          <motion.div
            key="checked"
            initial={{ scale: 0.5, opacity: 0, rotate: -45 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            exit={{ scale: 0.5, opacity: 0 }}
            transition={{
              type: 'spring',
              stiffness: 300,
              damping: 20,
            }}
            className={cn("flex items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400 shadow-md", SIZE[size])}
          >
            <svg
              className={SIZEICON[size]}
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              viewBox="0 0 24 24"
            >
              <motion.path
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.3, delay: 0.1 }}
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M5 13l4 4L19 7"
              />
            </svg>
          </motion.div>
        )}

        {currentStatus === "failure" && (
          // BADGE DE X (VERMELHO)
          <motion.div
            key="unchecked"
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{
              type: 'spring',
              stiffness: 300,
              damping: 25,
            }}
            className={cn("flex items-center justify-center w-10 h-10 rounded-full bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400 shadow-md", SIZE[size])}
          >
            <svg
              className={SIZEICON[size]}
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              viewBox="0 0 24 24"
            >
              <motion.path
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.25 }}
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </motion.div>
        )}

        { }
      </AnimatePresence>
    </div>
  );
};