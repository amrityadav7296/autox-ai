const express = require('express');
const router = express.Router();
const { initiateAuth, handleCallback, disconnect, getStatus } = require('../controllers/xController');
const { protect } = require('../middleware/auth');

router.get('/auth', protect, initiateAuth);
router.get('/callback', handleCallback); // No auth — called by X
router.delete('/disconnect', protect, disconnect);
router.get('/status', protect, getStatus);

module.exports = router;
