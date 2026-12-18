import { existsSync } from "node:fs";

const MAC_CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

export function resolveChromeLaunchOptions(extraArgs: string[] = []): {
  headless: true;
  executablePath?: string;
  args: string[];
} {
  const envPath = process.env.CHROME_PATH || process.env.LB_CHROME;
  const executablePath = envPath && existsSync(envPath)
    ? envPath
    : existsSync(MAC_CHROME)
      ? MAC_CHROME
      : undefined;

  return {
    headless: true,
    ...(executablePath ? { executablePath } : {}),
    args: ["--disable-dev-shm-usage", "--no-sandbox", ...extraArgs],
  };
}
