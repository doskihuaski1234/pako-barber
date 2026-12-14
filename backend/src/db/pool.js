const mysql = require('mysql2/promise');
const { db } = require('../config/env');
module.exports = mysql.createPool({ ...db, dateStrings: true, decimalNumbers: true, connectionLimit: 10, charset: 'utf8mb4' });
