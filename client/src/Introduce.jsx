import React from 'react';
import { useNavigate } from 'react-router-dom';

const Introduce = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#1A2A40] text-white p-10 flex flex-col items-center justify-center">
      <h1 className="text-5xl font-bold mb-6 text-[#FADFDF]">About FinFlow</h1>
      <p className="max-w-2xl text-center text-gray-400 text-lg leading-relaxed">
        FinFlow Enterprise is a next-generation ledger system designed for 
        360° financial visibility. We help you track every transaction with 
        bank-grade security and real-time analytics.
      </p>
      
      <button 
        onClick={() => navigate('/')} 
        className="mt-10 border-2 border-[#5B3CC4] px-6 py-2 hover:bg-[#5B3CC4] transition"
      >
        Back to Portal
      </button>
    </div>
  );
};

export default Introduce;