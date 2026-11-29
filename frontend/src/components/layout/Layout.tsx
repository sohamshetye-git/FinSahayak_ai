import React from 'react';
import { Outlet } from 'react-router-dom';
import { Navbar } from './Navbar';

export const Layout: React.FC = () => {
  return (
    <div className="flex min-h-screen bg-fin-bg text-fin-text antialiased">
      <Navbar />
      <main className="flex-1 overflow-y-auto max-h-screen">
        <Outlet />
      </main>
    </div>
  );
};
