import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useParcels } from '../context/ParcelsContext';

const STATUS_LABELS = {
  PENDING:'In attesa', ASSIGNED:'Assegnato', PICKED_UP:'Ritirato',
  IN_TRANSIT:'In transito', DELIVERED:'Consegnato', FAILED:'Fallito', RETURNED:'Reso',
};
const STATUS_DOT = {
  PENDING:'bg-yellow-400', ASSIGNED:'bg-violet-400', PICKED_UP:'bg-orange-400',
  IN_TRANSIT:'bg-blue-400 animate-pulse', DELIVERED:'bg-green-400',
  FAILED:'bg-red-500', RETURNED:'bg-gray-500',
};

export default function RouteOverview() {
  const { parcels, loading } = useParcels();
  const navigate = useNavigate();

  const completed = parcels.filter(p => p.status === 'DELIVERED').length;
  const remaining = parcels.length - completed;
  const pct = parcels.length ? Math.round((completed / parcels.length) * 100) : 0;

  return (
    <div className="min-h-screen bg-surface-2 pb-safe">
      <header className="bg-white px-4 pt-10 pb-5 shadow-sm border-b border-slate-200">
        <h1 className="font-bold text-slate-900 text-lg">📋 Sequenza rotta</h1>
        <p className="text-slate-500 text-sm mt-0.5">{parcels.length} fermate totali</p>
      </header>

      {/* Stats bar */}
      <div className="px-4 pt-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 mb-4">
          <div className="flex gap-4 mb-3">
            <div className="flex-1 text-center">
              <p className="text-2xl font-bold text-slate-900">{parcels.length}</p>
              <p className="text-xs text-slate-500">Totale</p>
            </div>
            <div className="w-px bg-surface-3" />
            <div className="flex-1 text-center">
              <p className="text-2xl font-bold text-green-400">{completed}</p>
              <p className="text-xs text-slate-500">Completate</p>
            </div>
            <div className="w-px bg-surface-3" />
            <div className="flex-1 text-center">
              <p className="text-2xl font-bold text-blue-400">{remaining}</p>
              <p className="text-xs text-slate-500">Rimanenti</p>
            </div>
          </div>
          <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
            <div
              className="bg-gradient-to-r from-green-500 to-emerald-400 h-full rounded-full transition-all duration-700"
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="text-right text-xs text-slate-500 mt-1">{pct}% completato</p>
        </div>

        {/* Route sequence */}
        <div className="space-y-2 pb-4">
          {loading ? (
            <div className="flex justify-center py-12">
              <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : parcels.map((parcel, idx) => {
            const done = parcel.status === 'DELIVERED';
            return (
              <div
                key={parcel.id}
                onClick={() => navigate(`/delivery/${parcel.id}`)}
                className={`flex gap-3 bg-white border border-slate-200 rounded-xl p-3.5 cursor-pointer hover:bg-slate-50 transition-colors animate-fade-in`}
                style={{ animationDelay: `${idx * 30}ms` }}
              >
                {/* Step number with vertical connector */}
                <div className="flex flex-col items-center gap-0">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                    done ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-700'
                  }`}>
                    {done ? '✓' : parcel.routeOrder || idx + 1}
                  </div>
                  {idx < parcels.length - 1 && (
                    <div className={`w-0.5 h-full mt-1 ${done ? 'bg-green-200' : 'bg-slate-200'}`} style={{ minHeight: 8 }} />
                  )}
                </div>

                <div className={`flex-1 min-w-0 ${done ? 'opacity-50' : ''}`}>
                  <div className="flex justify-between items-start gap-2">
                    <p className="font-semibold text-slate-900 text-sm truncate">{parcel.recipientName}</p>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className={`w-2 h-2 rounded-full ${STATUS_DOT[parcel.status] || 'bg-gray-500'}`} />
                      <span className="text-xs text-slate-500">{STATUS_LABELS[parcel.status]}</span>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 truncate mt-0.5">📍 {parcel.recipientAddress}, {parcel.recipientCity}</p>
                  <p className="text-xs text-slate-600 mt-0.5">#{parcel.code}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

    </div>
  );
}
