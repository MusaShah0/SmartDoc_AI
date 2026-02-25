require('dotenv').config(); 

const { retrieveRelevantChunks } = require('../Services/retrival.services');
const {generateAnswer}= require('../Services/generation.services')

const runLiveTest = async () => {
    try {
       

        
/* 
        Why does the recipient wait for z confirmations (z blocks added after the transaction block) before considering a transaction final?
        If 𝑝>𝑞  (honest miners control more hash power than the attacker), why does the attacker’s probability of catching up drop exponentially as the number of blocks z increases?
        Why do multi-input transactions weaken anonymity, and how can revealing one key owner expose other related transactions?
        Why is it recommended to use a new key pair for each transaction, and how does this help prevent transaction linking?
        Why is Bitcoin’s transaction visibility compared to the “tape” of stock exchanges, and what information is intentionally hidden in both cases?
        If all Bitcoin transactions are publicly visible, how is user privacy still maintained?
        How does Bitcoin’s privacy model differ from the traditional banking system’s privacy model?
        How does the proof-of-work mechanism in Bitcoin ensure security, prevent Sybil attacks (one-IP-one-vote problem), and make it computationally impractical for an attacker to modify past blocks, and why is difficulty adjustment necessary over time?
        How does the proposed peer-to-peer proof-of-work system eliminate the need for trust in electronic transactions, prevent double-spending, and maintain consensus even when nodes freely join and leave the network?
        */
        //const userQuery = "How does the proposed peer-to-peer proof-of-work system eliminate the need for trust in electronic transactions, prevent double-spending, and maintain consensus even when nodes freely join and leave the network?"; 
        
        const options = {
            topK: 3,                 // Bring back the top 3 closest matches
            scoreThreshold: 0.10,    // Kept very low (10%) just to guarantee we see results during testing
            fileName: "bitcoin.pdf",
            userQuery:"If all Bitcoin transactions are publicly visible, how is user privacy still maintained?"
        };

        // 3. Execute the search
        const result = await retrieveRelevantChunks(options);
        

        //const res= await generateAnswer(options.userQuery,result.results)

        console.log(result)



        /* // 4. Print the beautiful results
        console.log("\n==============================================");
        console.log("🎯 SEARCH RESULTS:");
        console.log("==============================================");
        
        // Using JSON.stringify with null, 2 makes it print out formatted and highly readable
        console.log(JSON.stringify(result, null, 2));
        
        console.log("\n✅ Live test completed successfully."); */

    } catch (error) {
        console.error("\n❌ Live Test Failed:", error);
    }
};

// Execute the function
runLiveTest();