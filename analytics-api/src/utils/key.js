const bcrypt = require('bcrypt');
const { v4: uuidv4 } = require('uuid');

async function hashKey(raw) {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(raw, salt);
}

async function compareKey(raw, hash) {
  return bcrypt.compare(raw, hash);
}

function generateRawKey() {
  return uuidv4() + '.' + Math.random().toString(36).slice(2);
}

module.exports = { hashKey, compareKey, generateRawKey };
