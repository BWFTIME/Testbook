'use strict';
// Run only on the recipient's computer. No network requests; never uploads secrets.
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const raw=process.argv[2];if(!raw){console.error('Usage: node tools/generate-env.cjs https://YOUR-SITE.vercel.app');process.exit(1)}
const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash||u.hostname==='ascend-toppers.vercel.app')throw Error('Use YOUR OWN exact HTTPS production origin, not the original Ascend domain.');
const out=path.resolve(__dirname,'../.private-setup');if(fs.existsSync(out))throw Error('Private setup already exists. Do not rotate keys on an enrolled site. Keep the existing files safe.');fs.mkdirSync(out,{mode:0o700});
const token=crypto.randomBytes(32).toString('base64url'),values={ONYX_ORIGIN:u.origin,ONYX_ENCRYPTION_KEY:crypto.randomBytes(32).toString('base64'),ONYX_SETUP_HASH:crypto.createHash('sha256').update(token).digest('hex'),CRON_SECRET:crypto.randomBytes(32).toString('base64url')};
fs.writeFileSync(path.join(out,'VERCEL-ENV-PRIVATE.txt'),Object.entries(values).map(([k,v])=>k+'='+v).join('\n')+'\n',{mode:0o600});
fs.writeFileSync(path.join(out,'OWNER-SETUP-PRIVATE.txt'),'Open only after your own Redis + environment variables + redeployment are ready:\n'+u.origin+'/admin.html#setup='+token+'\n\nChoose a new private password, enroll Authenticator and passkey/browser key. Save the one-time recovery key offline. Never share this setup link, generated keys, database tokens or QR. Do not change the encryption key after setup.\n',{mode:0o600});
console.log('Generated locally in .private-setup/. Keep these files PRIVATE. Add the 4 values to Vercel Production Environment Variables, connect YOUR OWN Redis database, then redeploy. Your original Ascend site was not contacted or modified.');
