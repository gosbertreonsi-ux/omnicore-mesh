import express from 'express';
import {append,recent,health} from './ledger.ts';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import cors from 'cors'; // 1. Bring in the CORS package
import type { Request, Response } from 'express';
import type { NetworkPacket } from '../../shared/types.ts';
import { verifyHmacSignature } from './security.ts';
import { orchestrateNaturalLanguageIntent } from './aiOrchestrator.ts';

// 1. Initialize System Application Infrastructure
const app = express();
app.disable('x-powered-by');
app.use(cors({ origin: (process.env.CORS_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173').split(',').map(value => value.trim()) }));
app.use(express.json({ limit: '64kb' }));

function authorized(req: Request, role: unknown) {
 const key = role === 'SYSTEM_ADMIN' ? process.env.ADMIN_TOKEN : role === 'FINANCIAL_MANAGER' ? process.env.FINANCE_TOKEN : role === 'STANDARD_USER' ? process.env.VIEWER_TOKEN : undefined;
 const actual = Buffer.from(req.get('authorization') || '');
 const expected = Buffer.from('Bearer ' + (key || ''));
 return !!key && key.length >= 32 && actual.length === expected.length && timingSafeEqual(actual, expected);
}
app.get('/health', (_req,res)=>{try{health();res.json({status:'ok',storage:'sqlite',mode:'simulation'})}catch{res.status(503).json({status:'unavailable'})}});
app.get('/api/v1/ledger',(req,res)=>{if(!authorized(req,req.get('x-user-role'))){res.status(401).json({success:false,error:'Authentication required'});return;}try{res.set('Cache-Control','no-store').json({success:true,records:recent()})}catch{res.status(503).json({success:false,error:'Ledger unavailable'})}});

/**
 * 2. Security Validation Route (Full Stack + Security Layer Interface)
 * Enforces Upstream HMAC Verification and Role-Based Access Barriers (RBAC)
 */
app.post('/api/v1/gateway/route', (req: Request, res: Response): void => {
  const packet: NetworkPacket = req.body;
  
  // A. Structural Checklist Validation
  if (!packet || typeof packet.route !== 'string' || packet.route.length > 200 || !packet.payload || typeof packet.payload !== 'object') {
    res.status(400).json({ success: false, error: 'Malformed payload network package string.' });
    return;
  }

  if (!authorized(req, req.get('x-user-role'))) { res.status(401).json({success:false,error:'Authentication required'}); return; }
  if (!['/api/v1/payments/settle','/api/v1/payments/execute'].includes(packet.route)) {res.status(400).json({success:false,error:'Unsupported route'});return;}
  // B. Upstream HMAC Integrity Gate Verification
  const incomingSignature = req.headers['x-signature'] as string;
  const userRole = req.headers['x-user-role'];
  const isPayloadAuthentic = verifyHmacSignature({ route: packet.route, payload: packet.payload, role: userRole ?? null }, incomingSignature);

  if (!isPayloadAuthentic) {
    res.status(401).json({ 
      success: false, 
      error: 'CRITICAL: Upstream HMAC Verification failed. Tampered or unsigned data dropped!' 
    });
    return;
  }

  // C. Role-Based Access Control (RBAC) Barriers
  if (userRole !== 'SYSTEM_ADMIN' && userRole !== 'FINANCIAL_MANAGER') {
    res.status(403).json({
      success: false,
      error: 'SECURITY EXCEPTION: Active role tier has insufficient clearance for ledger modification.'
    });
    return;
  }

  // D. Secure Data Ledger Append Action
  const { transactionId, merchantId, amount, currency, status } = packet.payload;
  const issuedAt = Date.parse(packet.payload.timestamp);
  if (typeof transactionId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(transactionId) ||
      typeof merchantId !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(merchantId) ||
      typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0 || amount > 9999999999.99 || Math.abs(amount*100-Math.round(amount*100))>0.0001 ||
      typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency) ||
      !['PENDING', 'SUCCESS', 'FAILED'].includes(status) ||
      !Number.isFinite(issuedAt) || Math.abs(Date.now() - issuedAt) > 300000) {
    res.status(400).json({ success: false, error: 'Invalid or expired transaction' });
    return;
  }
  const record = {
    id: randomUUID(),
    transactionId,
    merchantId,
    amount,
    currency,
    status,
    timestamp: new Date().toISOString()
  };

  try {if(!append(record)){res.status(409).json({success:false,error:'Duplicate transaction'});return;}}catch{res.status(503).json({success:false,error:'Ledger unavailable'});return;}
  
  res.status(200).json({
    success: true,
    message: 'Event safely passed security checks and successfully routed.',
    dispatchedRoute: packet.route,
    ledgerIndex: record
  });
});

/**
 * 3. AI Core Orchestrator Entry (AI Systems Layer Interface)
 * Intercepts text strings and matches them to strict deterministic JSON shapes
 */
app.post('/api/v1/ai/orchestrate', (req: Request, res: Response): void => {
  const role = req.get('x-user-role');
  if (!authorized(req, role)) {res.status(401).json({success:false,error:'Authentication required'});return;}
  if (role !== 'SYSTEM_ADMIN' && role !== 'FINANCIAL_MANAGER') {res.status(403).json({success:false,error:'Insufficient role'});return;}
  if (!process.env.HMAC_SECRET_KEY || Buffer.byteLength(process.env.HMAC_SECRET_KEY)<32) {res.status(503).json({success:false,error:'Signing unavailable'});return;}
  const { prompt } = req.body || {};

  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 4000) {
    res.status(400).json({ success: false, error: 'AI Orchestrator requires an unstructured prompt input string.' });
    return;
  }

  // Process free-form natural language using the Multi-Agent framework
  const orchestrationResult = orchestrateNaturalLanguageIntent(prompt, role);

  if (!orchestrationResult) {
    res.status(422).json({
      success: false,
      error: 'AI Core Exception: Unidentified user intent string. No specialized agent swarm caught the packet.'
    });
    return;
  }

  res.status(200).json({
    success: true,
    message: 'AI Swarm successfully generated type-valid secure payload packets deterministic data blocks.',
    orchestration: orchestrationResult
  });
});

// 4. Execution Initialization Target
const PORT = Number(process.env.PORT || 5001);
app.listen(PORT, () => {
  console.log(`🚀 Secure OmniCore Gateway active on port 5001`);
});
