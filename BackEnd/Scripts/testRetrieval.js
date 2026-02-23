require('dotenv').config(); 

const { retrieveRelevantChunks } = require('../Services/retrival.services');
const {generateAnswer}= require('../Services/generation.services')

const runLiveTest = async () => {
    try {
       

        // --- EDIT THESE PARAMETERS TO TEST YOUR ACTUAL DATA ---
        const userQuery = "who is the capital of pakistan?"; 
        
        const options = {
            topK: 3,                 // Bring back the top 3 closest matches
            scoreThreshold: 0.10,    // Kept very low (10%) just to guarantee we see results during testing
            fileName: "bitcoin.pdf" 
        };

        // 3. Execute the search
        const result = await retrieveRelevantChunks(userQuery, options);
        console.log(typeof result)

        const res= await generateAnswer(userQuery,result.results)

        console.log(res)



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