const express = require('express');
const router = express.Router();
const {
    getSettings,
    updateSettings,
    toggleAutomation,
    triggerNow,
    debugStatus,
} = require('../controllers/automationController');
const { protect } = require('../middleware/auth');

router.get('/settings', protect, getSettings);
router.put('/settings', protect, updateSettings);
router.post('/toggle', protect, toggleAutomation);
router.post('/trigger', protect, triggerNow);
router.get('/debug', protect, debugStatus);

module.exports = router;
