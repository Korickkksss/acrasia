// pm2 keeps the bot alive: restarts on crash, on memory leaks, and after a server reboot.
//   npm i -g pm2
//   pm2 start ecosystem.config.js
//   pm2 save && pm2 startup     (run the command it prints, so the bot starts on boot)
module.exports = {
  apps: [{
    name: 'discord-bot',
    script: 'index.js',
    autorestart: true,
    max_restarts: 50,
    restart_delay: 5000,
    exp_backoff_restart_delay: 200,
    max_memory_restart: '400M',
    env: { NODE_ENV: 'production' },
  }],
};
