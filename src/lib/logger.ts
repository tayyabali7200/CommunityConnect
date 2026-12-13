function isDev(): boolean {
  return typeof __DEV__ !== 'undefined' ? __DEV__ : process.env.NODE_ENV !== 'production';
}

export const logger = {
  debug(message: string, ...args: unknown[]): void {
    if (isDev()) {
      console.debug(`[DEBUG] ${message}`, ...args);
    }
  },
  info(message: string, ...args: unknown[]): void {
    if (isDev()) {
      console.info(`[INFO] ${message}`, ...args);
    }
  },
  warn(message: string, ...args: unknown[]): void {
    if (isDev()) {
      console.warn(`[WARN] ${message}`, ...args);
    }
  },
  error(message: string, ...args: unknown[]): void {
    if (isDev()) {
      console.error(`[ERROR] ${message}`, ...args);
    }
  },
};
