import React, { useState, useEffect } from 'react';
import { FolderLock, Upload, FileCheck2, Trash2, ShieldCheck, CheckCircle2, Clock, PlusCircle } from 'lucide-react';
import api from '../services/api';

export const DocumentsPage: React.FC = () => {
  const [documents, setDocuments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const currentUser = (() => {
    try {
      const saved = localStorage.getItem('finsahayak_user');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return { name: 'Rohan Sharma', email: 'demo@finsahayak.in' };
  })();

  const fetchDocuments = async () => {
    try {
      setLoading(true);
      const res = await api.get('/documents');
      setDocuments(res.data);
    } catch (err) {
      console.error('Error fetching documents:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, []);

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-blue">
            <FolderLock className="w-4 h-4" /> Secure Document Vault
          </div>
          <h2 className="text-2xl font-black text-navy-800 mt-1">
            {currentUser.name}'s Document Vault
          </h2>
          <p className="text-xs text-fin-muted">
            Uploaded salary slips, claim receipts, and policies matched to {currentUser.email}.
          </p>
        </div>

        <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-100 text-xs text-fin-success font-semibold flex items-center gap-2">
          <ShieldCheck className="w-4 h-4" /> Local Encrypted Vault
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm space-y-4">
        <h3 className="font-bold text-sm text-navy-800">Stored Financial Evidence</h3>
        
        {loading ? (
          <div className="p-8 text-center text-xs text-gray-500">Loading documents...</div>
        ) : documents.length === 0 ? (
          <div className="p-10 border-2 border-dashed border-gray-200 rounded-2xl text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-brand-blue flex items-center justify-center mx-auto">
              <FolderLock className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-bold text-navy-800">No documents uploaded yet for {currentUser.name}</p>
              <p className="text-xs text-gray-400 mt-1">
                Upload financial evidence in Evidence Matcher or AI Copilot to see verified records here.
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {documents.map((d) => (
              <div key={d.id} className="p-4 rounded-xl border border-gray-200/80 bg-fin-bg space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-brand-blue bg-blue-50 px-2 py-0.5 rounded-full">
                    {d.type}
                  </span>
                  <span className={`text-xs font-bold flex items-center gap-1 ${
                    d.status === 'Verified' ? 'text-fin-success' : 'text-amber-600'
                  }`}>
                    {d.status === 'Verified' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <Clock className="w-3.5 h-3.5" />
                    )} 
                    {d.status}
                  </span>
                </div>
                <h4 className="font-bold text-sm text-navy-800">{d.name}</h4>
                <p className="text-xs text-fin-muted">{d.extracted}</p>
                <div className="pt-2 border-t border-gray-200 text-[11px] text-gray-400">
                  Uploaded: {d.date}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
