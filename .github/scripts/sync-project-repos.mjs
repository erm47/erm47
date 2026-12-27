import { readFileSync, writeFileSync } from "node:fs";

const configPath = "profile.json";
const profile = JSON.parse(readFileSync(configPath, "utf8"));
const projects = profile.projects;

if (projects?.source === "manual" && Array.isArray(projects.repos) && profile.login) {
  const headers = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "expressive-profile-repo-sync",
  };
  if (process.env.GH_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GH_TOKEN}`;
  }

  const resolved = [];
  const seen = new Set();
  let changed = false;
  const login = profile.login;

  for (const name of projects.repos) {
    let current = name;
    try {
      const response = await fetch(
        `https://api.github.com/repos/${encodeURIComponent(login)}/${encodeURIComponent(name)}`,
        { headers, redirect: "follow" },
      );
      if (response.ok) {
        const repo = await response.json();
        if (
          typeof repo.name === "string" &&
          repo.name !== name &&
          repo.owner?.login?.toLowerCase() === login.toLowerCase()
        ) {
          current = repo.name;
          changed = true;
          console.log(`Project repo renamed: ${name} -> ${current}`);
        }
      } else {
        console.warn(`Could not resolve ${login}/${name}: HTTP ${response.status}`);
      }
    } catch (error) {
      console.warn(`Could not resolve ${login}/${name}: ${error.message}`);
    }

    if (!seen.has(current)) {
      seen.add(current);
      resolved.push(current);
    } else {
      changed = true;
    }
  }

  if (changed) {
    projects.repos = resolved;
    writeFileSync(configPath, `${JSON.stringify(profile, null, 2)}\n`);
    console.log(`Updated ${configPath}`);
  } else {
    console.log("Project repository names are up to date");
  }
}
