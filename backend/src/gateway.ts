import express from 'express';
import { randomUUID } from 'node:crypto';
import cors from 'cors'; // 1. Bring in the CORS package
import type { Request, Response } from 'express';
import type { NetworkPacket } from '../../shared/types.ts';
import { verifyHmacSignature } from './security.ts';
import { orchestrateNaturalLanguageIntent } from './aiOrchestrator.ts';

// 1. Initialize System Application Infrastructure
const app = express();
app.disable('x-powered-by');
app.use(cors({ origin: (process.env.CORS_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000').split(',').map(value => value.trim()) }));
app.use(express.json({ limit: '64kb' }));

// Presentation In-Memory Ledger Storage Index
const transactionDatabase: any[] = [];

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
  const { transactionId, amount, currency, status } = packet.payload;
  const issuedAt = Date.parse(packet.payload.timestamp);
  if (typeof transactionId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(transactionId) ||
      typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0 ||
      typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency) ||
      !['PENDING', 'SUCCESS', 'FAILED'].includes(status) ||
      !Number.isFinite(issuedAt) || Math.abs(Date.now() - issuedAt) > 300000) {
    res.status(400).json({ success: false, error: 'Invalid or expired transaction' });
    return;
  }
  if (transactionDatabase.some(record => record.transactionId === transactionId)) {
    res.status(409).json({ success: false, error: 'Duplicate transaction' });
    return;
  }
  if (transactionDatabase.length >= 10000) {
    res.status(503).json({ success: false, error: 'Ledger capacity reached' });
    return;
  }
  const record = {
    id: randomUUID(),
    transactionId,
    amount,
    currency,
    status,
    timestamp: new Date().toISOString()
  };

  transactionDatabase.push(record);
  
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
  const { prompt } = req.body;

  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 4000) {
    res.status(400).json({ success: false, error: 'AI Orchestrator requires an unstructured prompt input string.' });
    return;
  }

  // Process free-form natural language using the Multi-Agent framework
  const orchestrationResult = orchestrateNaturalLanguageIntent(prompt);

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
const PORT = process.env.PORT || 5001;
app.listen(PORT, () => {
  console.log(`🚀 Secure OmniCore Gateway active on port 5001`);
});
