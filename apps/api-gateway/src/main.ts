/**
 * This is not a production server yet!
 * This is only a minimal backend to get started.
 */

import express from 'express';
import * as path from 'path';
import cors from 'cors'
import morgan from 'morgan'
import rateLimit from 'express-rate-limit';
import proxy from 'express-http-proxy'
import cookieParser from 'cookie-parser'
import { initializeSiteConfig } from './libs/initializeSiteConfig';
const app = express();

app.use(morgan('dev'))
app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:3001', 'http://localhost:3002'],
  allowedHeaders: ["Authorization",'Content-Type'],
  credentials: true,
}))
app.use(cookieParser())
app.set("trust proxy" , 1)

const limiter = rateLimit({
	windowMs: 15 * 60 * 1000, // 15 minutes
	limit: (req) => ('user' in req && req.user ? 1000 : 100), // Limit each IP to 100 requests per `window` (here, per 15 minutes).
	standardHeaders: 'draft-8', // draft-6: `RateLimit-*` headers; draft-7 & draft-8: combined `RateLimit` header
	legacyHeaders: false, // Disable the `X-RateLimit-*` headers.
	ipv6Subnet: 56, // Set to 60 or 64 to be less aggressive, or 52 or 48 to be more aggressive
	// store: ... , // Redis, Memcached, etc. See below.
})

// Apply the rate limiting middleware to all requests.
app.use(limiter)

app.post(
  ['/order/api/stripe-webhook', '/order/api/create-order'],
  proxy('http://localhost:6004', {
    parseReqBody: false,
    proxyReqPathResolver: () => '/api/create-order',
  }),
)

app.use(express.json({limit: '10mb'}))
app.use(express.urlencoded({limit: '10mb', extended: true}))

app.use('/assets', express.static(path.join(__dirname, 'assets')));

app.get('/gateway-health', (req, res) => {
  res.send({ message: 'Welcome to api-gateway!' });
});

app.use("/chatting", proxy("http://localhost:6006"))
app.use('/notification', proxy('http://localhost:6009'))
app.use('/admin', proxy("http://localhost:6005"))
app.use('/order', proxy('http://localhost:6004'))
app.use('/seller', proxy('http://localhost:6001'))
app.use("/recommendation", proxy("http://localhost:6007"))
app.use('/product', proxy("http://localhost:6002"))
app.use('/', proxy("http://localhost:6001"))

// Don't put '/' route at the top cuz it will always gonna executed when you will try to go to any route first 

const port = process.env.PORT || 8080;
const server = app.listen(port, async () => {
	console.log(`Listening at http://localhost:${port}/api`);
  try {
    await initializeSiteConfig()
    console.log("Site config inititalised successfully")
  } catch (error) {
    console.log('Failed to initialise site config:', error)
  }
});
server.on('error', console.error);
