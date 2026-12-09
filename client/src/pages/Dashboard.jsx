import React from 'react';
import { useNavigate } from 'react-router-dom';

const Dashboard = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#F5EFE6] flex flex-col items-center justify-center">
      <div className="bg-white p-12 rounded-2xl shadow-2xl text-center border-t-8 border-[#5B3CC4]">
        <h1 className="text-4xl font-black text-[#1A2A40] mb-2">Welcome Back!</h1>
        <p className="text-gray-500 mb-8">You are securely logged into the FinFlow Ledger.</p>
        <button 
          onClick={() => navigate('/')}
          className="bg-[#1A2A40] text-white px-8 py-3 rounded-full font-bold hover:bg-black transition shadow-lg"
        >
          Logout Securely
        </button>
      </div>
    </div>
  );
};

export default Dashboard;

