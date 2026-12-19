const fs = require('node:fs')
const path = require('node:path')

// Resolve from the dashboard installation, never from the project being reviewed.
const roots = [
  path.join(__dirname, 'node_modules'),
  path.join(path.dirname(process.execPath), 'node_modules'),
  process.env.APPDATA && path.join(process.env.APPDATA, 'npm', 'node_modules'),
  process.env.npm_config_prefix && path.join(process.env.npm_config_prefix, 'node_modules'),
].filter(Boolean)

function locate(kind) {
  const [key, relative] = {
    pi: ['SIDECAR_PI_CLI', '@earendil-works/pi-coding-agent/dist/bundle/cli.js'],
    claude: ['SIDECAR_CLAUDE_EXE', '@anthropic-ai/claude-code/bin/claude.exe'],
  }[kind]
  const custom = process.env[key]
  const choices = custom ? [custom] : roots.map((root) => path.join(root, relative))
  const file = choices.find((f) => path.isAbsolute(f) && fs.statSync(f, { throwIfNoEntry: false })?.isFile())
  if (!file)
    throw Error('Cannot find ' + kind + '. Set ' + key + ' to an absolute path to ' + path.basename(relative))
  return file
}
module.exports = { locate }
