import { LotesError } from "../errors.js";
import { systemClock } from "../ports/clock.js";
import { joinProjectPath, normalizeProjectPath, normalizeRelativePath } from "../path.js";
import type { InitProjectInput, LoadProjectInput, LotesConfig, LotesProject } from "./types.js";

const configFileName = ".lotes";

/**
 * Creates a Lotes project config and assets directory, then returns a loaded project context.
 */
export async function initProject(input: InitProjectInput): Promise<LotesProject> {
  const rootPath = normalizeProjectPath(input.rootPath);
  const configPath = joinProjectPath(rootPath, configFileName);
  const exists = await input.fs.exists(configPath);

  if (exists && input.overwrite !== true) {
    throw new LotesError("CONFIG_INVALID", `Project config already exists: ${configPath}`);
  }

  const config = normalizeConfig({ assetsDir: "assets", ...input.config });

  await input.fs.mkdir(rootPath);
  await input.fs.writeFile(configPath, `${JSON.stringify(config, null, 2)}\n`);
  await input.fs.mkdir(joinProjectPath(rootPath, config.assetsDir));

  return createProject({ ...input, rootPath, config });
}

/**
 * Loads an existing Lotes project by reading and validating the `.lotes` config file.
 */
export async function loadProject(input: LoadProjectInput): Promise<LotesProject> {
  const rootPath = normalizeProjectPath(input.rootPath);
  const configPath = joinProjectPath(rootPath, configFileName);

  if (!(await input.fs.exists(configPath))) {
    throw new LotesError("CONFIG_NOT_FOUND", `Project config not found: ${configPath}`);
  }

  const rawConfig = await input.fs.readFile(configPath);
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawConfig);
  } catch (error) {
    throw new LotesError("CONFIG_INVALID", `Project config is not valid JSON: ${String(error)}`);
  }

  return createProject({ ...input, rootPath, config: normalizeConfig(parsed) });
}

/**
 * Builds the runtime project context shared by all core use cases.
 */
function createProject(input: LoadProjectInput & { config: LotesConfig }): LotesProject {
  return {
    rootPath: normalizeProjectPath(input.rootPath),
    config: input.config,
    fs: input.fs,
    clock: input.clock ?? systemClock,
    indexes: {
      notes: null,
    },
  };
}

/**
 * Validates project config shape and applies core defaults.
 */
function normalizeConfig(value: unknown): LotesConfig {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new LotesError("CONFIG_INVALID", "Project config must be an object.");
  }

  const raw = value as Record<string, unknown>;
  const assetsDir = raw.assetsDir === undefined ? "assets" : raw.assetsDir;

  if (typeof assetsDir !== "string") {
    throw new LotesError("CONFIG_INVALID", "Project config assetsDir must be a string.");
  }

  return {
    assetsDir: normalizeRelativePath(assetsDir),
    ...(raw.schema === undefined ? {} : { schema: raw.schema }),
  };
}
