import { unlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

function required(name) {
  const value = process.env[name];
  if (!value?.trim()) throw new Error(`Missing ${name}`);
  return value;
}

const project = { scriptId: required('SCRIPT_ID'), rootDir: 'src' };
const credentials = {
  type: 'authorized_user',
  client_id: required('CLIENT_ID'),
  client_secret: required('CLIENT_SECRET'),
  refresh_token: required('REFRESH_TOKEN'),
};

// Resolve rootDir relative to the project file. Never overwrite a local login.
const options = { flag: 'wx', mode: 0o600 };
writeFileSync('.clasp.json', JSON.stringify(project), options);
try {
  const login = { tokens: { default: credentials } };
  writeFileSync(join(homedir(), '.clasprc.json'), JSON.stringify(login), options);
} catch (error) {
  unlinkSync('.clasp.json');
  throw error;
}
