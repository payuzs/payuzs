#!/usr/bin/env node
/**
 * Guards npm publishing: every `packages/*` manifest must share one version,
 * and on a GitHub release the tag must agree with it.
 *
 * The release workflow publishes all `@payuzs/*` packages with whatever version
 * is in their package.json and `--no-git-checks`, so a partial bump (one package
 * moved, another left behind) would publish mismatched packages, and a stale tag
 * would publish versions that do not match the release it claims to be.
 *
 * Environment:
 *   RELEASE_TAG - tag being released (e.g. `v0.1.2` or `@payuzs/sdk@0.1.2`).
 *                 Optional; when absent only cross-package parity is checked.
 */
import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

interface PackageManifest {
  name: string;
  version: string;
}

const packagesDir = fileURLToPath(new URL("../packages/", import.meta.url));
const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/u;

/** `v1.2.3` and `@scope/pkg@1.2.3` both reduce to a plain version, else null. */
function versionFromTag(tag: string | undefined): string | null {
  if (tag === undefined || tag === "") return null;
  const name = tag.replace(/^refs\/tags\//u, "").trim();
  const scoped = name.includes("@") ? name.slice(name.lastIndexOf("@") + 1) : name;
  const candidate = scoped.replace(/^[vV](?=\d)/u, "");
  return SEMVER.test(candidate) ? candidate : null;
}

function asManifest(value: unknown): PackageManifest | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  const { name, version } = record;
  if (typeof name !== "string" || typeof version !== "string") return null;
  return { name, version };
}

function fail(message: string): void {
  console.error(`::error::${message}`);
  process.exitCode = 1;
}

const entries = await readdir(packagesDir, { withFileTypes: true });
const dirs = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);

const packages = (
  await Promise.all(
    dirs.map(async (dir): Promise<PackageManifest | null> => {
      const manifestPath = `${packagesDir}${dir}/package.json`;
      let raw: string;
      try {
        raw = await readFile(manifestPath, "utf8");
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
        fail(`Failed to read ${manifestPath}: ${(err as Error).message}`);
        return null;
      }

      try {
        const parsed: unknown = JSON.parse(raw);
        const manifest = asManifest(parsed);
        if (manifest === null) {
          fail(`${manifestPath} must define string "name" and "version" fields.`);
        }
        return manifest;
      } catch (err) {
        fail(`Failed to parse ${manifestPath}: ${(err as Error).message}`);
        return null;
      }
    }),
  )
).filter((pkg): pkg is PackageManifest => pkg !== null);

if (packages.length === 0) {
  fail(`No package manifests found in ${packagesDir}`);
  process.exit(1);
}

for (const pkg of packages) {
  if (!SEMVER.test(pkg.version)) {
    fail(`${pkg.name} has an invalid version: ${JSON.stringify(pkg.version)}`);
  }
}

const versions = new Set(packages.map((pkg) => pkg.version));
const expected = packages[0].version;

if (versions.size > 1) {
  const detail = packages.map((pkg) => `${pkg.name}@${pkg.version}`).join(", ");
  fail(`Workspace packages must share one version, found: ${detail}`);
} else {
  console.log(`Packages share version ${expected}: ${packages.map((pkg) => pkg.name).join(", ")}`);
}

const tag = process.env["RELEASE_TAG"];
const tagVersion = versionFromTag(tag);

if (tag === undefined || tag === "") {
  console.log("No release tag to check.");
} else if (tagVersion === null) {
  console.log(`Tag ${JSON.stringify(tag)} is not a version tag; skipping tag check.`);
} else if (tagVersion === expected) {
  console.log(`Release tag ${JSON.stringify(tag)} matches package version ${expected}.`);
} else {
  fail(
    `Release tag ${JSON.stringify(tag)} implies ${tagVersion}, but packages are at ${expected}. Bump the packages or retag the release.`,
  );
}
