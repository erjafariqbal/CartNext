import { useState } from 'react';
import { addressAPI } from '../api.js';
import { errorText } from '../format.js';

const STATES = ['Andhra Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu & Kashmir',
  'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Odisha', 'Punjab', 'Rajasthan', 'Tamil Nadu', 'Telangana',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];

const EMPTY = { name: '', phone: '', pincode: '', line1: '', line2: '', landmark: '', city: '', state: '', type: 'HOME' };

export default function AddressForm({ initial, onSaved, onCancel }) {
  const [f, setF] = useState({ ...EMPTY, ...initial });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    const body = { name: f.name, phone: f.phone, pincode: f.pincode, line1: f.line1, line2: f.line2 || '', landmark: f.landmark || '', city: f.city, state: f.state, type: f.type };
    try {
      const { data } = initial?.id ? await addressAPI.update(initial.id, body) : await addressAPI.create(body);
      onSaved(data);
    } catch (err) {
      setError(errorText(err, 'Could not save the address'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-3 bg-brand-50/50 p-5 sm:grid-cols-2">
      <div><label className="label" htmlFor="a-name">Full name</label><input id="a-name" className="input" required maxLength={60} value={f.name} onChange={set('name')} /></div>
      <div><label className="label" htmlFor="a-phone">10-digit mobile number</label><input id="a-phone" className="input" required inputMode="numeric" maxLength={10} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '') })} /></div>
      <div><label className="label" htmlFor="a-pin">Pincode</label><input id="a-pin" className="input" required inputMode="numeric" maxLength={6} value={f.pincode} onChange={(e) => setF({ ...f, pincode: e.target.value.replace(/\D/g, '') })} /></div>
      <div><label className="label" htmlFor="a-city">City / District / Town</label><input id="a-city" className="input" required maxLength={60} value={f.city} onChange={set('city')} /></div>
      <div className="sm:col-span-2"><label className="label" htmlFor="a-line1">Address (house no, building, street, area)</label><textarea id="a-line1" className="input" rows={2} required maxLength={150} value={f.line1} onChange={set('line1')} /></div>
      <div><label className="label" htmlFor="a-land">Landmark (optional)</label><input id="a-land" className="input" maxLength={80} value={f.landmark} onChange={set('landmark')} /></div>
      <div><label className="label" htmlFor="a-state">State</label>
        <select id="a-state" className="input" required value={f.state} onChange={set('state')}>
          <option value="">Select state</option>{STATES.map((s) => <option key={s}>{s}</option>)}
        </select></div>
      <div className="flex items-center gap-4 text-sm sm:col-span-2">
        <span className="text-slate-500">Address type</span>
        {['HOME', 'WORK'].map((t) => (
          <label key={t} className="flex items-center gap-1.5"><input type="radio" checked={f.type === t} onChange={() => setF({ ...f, type: t })} className="accent-brand-600" />{t === 'HOME' ? 'Home' : 'Work'}</label>
        ))}
      </div>
      {error && <p className="text-sm text-red-600 sm:col-span-2">{error}</p>}
      <div className="flex gap-3 sm:col-span-2">
        <button disabled={saving} className="btn-coral px-8">{saving ? 'Saving…' : 'SAVE ADDRESS'}</button>
        {onCancel && <button type="button" onClick={onCancel} className="btn-ghost">Cancel</button>}
      </div>
    </form>
  );
}
