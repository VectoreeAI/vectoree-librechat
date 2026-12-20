require('dotenv').config();

const { bootstrapCredentials } = require('@librechat/api/credentials');

const credentialState = bootstrapCredentials();
const { prepareVectoreeStartup } = require('@librechat/api');
if (typeof prepareVectoreeStartup === 'function') {
  prepareVectoreeStartup({ env: process.env, projectRoot: process.cwd() });
}

module.exports = credentialState;
