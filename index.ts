import express from "express";
import type { NextFunction, Request, Response } from "express";
import client from "prom-client"

const requestCounter = new client.Counter({
    name: 'http_requests_total',
    help: 'Total number of HTTP request',
    labelNames: ['method', 'route', 'status_code']
})

const activeRequestGauge = new client.Gauge({
    name: 'active_users',
    help: 'number of active request'
});

const httpRequestDurationMicroseconds = new client.Histogram({
    name: 'http_request_duration_ms',
    help: 'Duration of HTTP requests in ms',
    labelNames: ['method', 'route', 'code'],
    buckets: [0.1, 5, 15, 50, 100, 300, 500, 1000, 3000, 5000] // Define your own buckets here
});

function middleware(req: Request, res: Response, next: NextFunction){
    if (req.path !== "/metrics"){
        activeRequestGauge.inc()
    }
    const startTime = Date.now();

    res.on('finish', () => {
        const endTime = Date.now()
        console.log(`Request took ${endTime - startTime} ms`);

        requestCounter.inc({
            method: req.method,
            route: req.route ? req.route.path : req.path,
            status_code : res.statusCode
        });
        
        if(req.route.path !== "/metrics"){
        activeRequestGauge.dec()
        }

        httpRequestDurationMicroseconds.observe({
            method :req.method,
            route : req.route ? req.route.path : req.path,
            code: res.statusCode
        }, endTime - startTime)
    });
    next();
};

const app = express();
app.use(middleware)


app.get("/cpu",async (req,res)=>{
    await new Promise(s => setTimeout(s, Math.random() * 1000))
    res.json({
        message: "cpu intensive task has been done."
    })
});

app.get("/users",(req,res)=>{
    res.json({
        message:"user"
    });
});

app.get("/metrics", async (req, res) => {
    const metrics = await client.register.metrics();
    console.log(client.register.contentType)
    res.set('Content-Type', client.register.contentType);
    res.end(metrics);
})


app.listen(3000);
