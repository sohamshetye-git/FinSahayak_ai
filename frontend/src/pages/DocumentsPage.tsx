import React, { useState } from 'react';
import { FolderLock, Upload, FileCheck2, Trash2, ShieldCheck, CheckCircle2 } from 'lucide-react';

export const DocumentsPage: React.FC = () => {
  const [documents, setDocuments] = useState<any[]>([
    {
      id: 'doc-1',
      name: 'Salary_Slip_Oct_2026.pdf',
      type: 'Proof of Income',
      status: 'Verified',
      extracted: 'Net Income: ₹45,000 / month',
      date: '28-Nov-2026'
    },
    {
      id: 'doc-2',
      name: 'StarHealth_Policy_Document.pdf',
      type: 'Insurance Policy',
      status: 'Verified',
      extracted: 'Sum Insured: ₹5,00,000 (0% Co-pay)',
      date: '27-Nov-2026'
    }
  ]);

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-blue">
            <FolderLock className="w-4 h-4" /> Secure Document Vault
          </div>
          <h2 className="text-2xl font-black text-navy-800 mt-1">
            Evidence & Document Vault
          </h2>
          <p className="text-xs text-fin-muted">
            Uploaded salary slips, claim receipts, and policies matched to active journey milestones.
          </p>
        </div>

        <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-100 text-xs text-fin-success font-semibold flex items-center gap-2">
          <ShieldCheck className="w-4 h-4" /> Local Encrypted Vault
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm space-y-4">
        <h3 className="font-bold text-sm text-navy-800">Stored Financial Evidence</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {documents.map((d) => (
            <div key={d.id} className="p-4 rounded-xl border border-gray-200/80 bg-fin-bg space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-bold text-brand-blue bg-blue-50 px-2 py-0.5 rounded-full">
                  {d.type}
                </span>
                <span className="text-xs font-bold text-fin-success flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {d.status}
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
      </div>
    </div>
  );
};
