import React from 'react';
// 1. Import the Router components
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import UploadDashboard from './Components/upload'
import ChatWindow from './Components/Chatwindow ';
// import ChatRoom from './ChatRoom'; // Your future chat component

function App() {
  return (
    // 2. Wrap your entire app (or at least your routes) in BrowserRouter
    <BrowserRouter>
      <Routes>
        {/* Your default route */}
        <Route path="/" element={<UploadDashboard />} />

        {/* Your future chat route */}
        <Route path="/chat" element={<ChatWindow />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;