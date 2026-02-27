import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
    stages: [
        { duration: '30s', target: 10 }, // Ramp up to 10 users
        { duration: '1m', target: 10 },  // Hold at 10 users
        { duration: '30s', target: 0 },  // Ramp down
    ],
    thresholds: {
        http_req_failed: ['rate<0.05'], // Allow max 5% failure
    },
};

export default function () {
    // 1. IMPORTANT: Put a REAL file name that exists in your Pinecone DB
    const fileName = encodeURIComponent("test-document.pdf"); 
    const userQuery = encodeURIComponent("What is the main summary of this document?");
    
    // 2. Pass variables in the URL (req.query) instead of a JSON body
    const url = `http://localhost:9000/api/chat?fileName=${fileName}&userQuery=${userQuery}&topK=5`;

    const params = {
        headers: {
            'Accept': 'text/event-stream',
        },
        timeout: '120s', // Give the LLM up to 2 minutes to finish streaming
    };

    // 3. Make a GET request
    const res = http.get(url, params);

    // 4. Validate that the stream completed successfully
    check(res, {
        'status is 200': (r) => r.status === 200,
        'stream completed successfully': (r) => r.body && r.body.includes('[DONE]'),
        'no backend errors': (r) => !r.body.includes('"type":"error"'),
    });

    sleep(1); // Think time between requests
}