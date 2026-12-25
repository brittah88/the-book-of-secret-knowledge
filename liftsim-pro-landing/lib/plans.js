'use strict';
const cfg = require('../config/plans.json');
const plans = cfg.plans;
function findPlan(id) { return plans.find((p) => p.id === id); }
module.exports = { plans, findPlan };
