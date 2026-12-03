"use client";

import { useState } from "react";
import { CheckCircle2, AlertCircle, Loader2, ArrowRight } from "lucide-react";
import Link from "next/link";

interface FormField {
  id: string;
  key: string;
  label: string;
  type: string;
  required: boolean;
  placeholder?: string;
  options?: string[];
}

interface EventRegistrationFormProps {
  eventId: string;
  eventTitle: string;
  capacity?: number | null;
  registrationCount?: number;
  formFields: FormField[];
  isOpen: boolean;
}

export default function EventRegistrationForm({
  eventId,
  eventTitle,
  formFields,
  isOpen,
}: EventRegistrationFormProps) {
  const [formData, setFormData] = useState<Record<string, string>>({
    fullName: "",
    email: "",
    college: "Sri Venkateswara College of Engineering",
    department: "Computer Science & Engineering",
    yearOfStudy: "3rd Year",
    phone: "",
  });

  const [customAnswers, setCustomAnswers] = useState<Record<string, any>>({});
  const [botField, setBotField] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [successResult, setSuccessResult] = useState<{
    registrationId: string;
    checkInCode: string;
  } | null>(null);

  if (!isOpen) {
    return (
      <div className="editorial-panel p-6 sm:p-8 text-center space-y-3">
        <div className="inline-flex h-10 w-10 items-center justify-center border border-[#E5E5E5] bg-white text-[#737373]">
          <AlertCircle className="h-5 w-5" />
        </div>
        <h3 className="text-base font-bold text-[#111111]">Registration Closed</h3>
        <p className="text-xs text-[#737373] max-w-sm mx-auto leading-relaxed">
          Registration for this event is currently not active or the registration window has passed.
        </p>
      </div>
    );
  }

  if (successResult) {
    return (
      <div className="editorial-panel p-6 sm:p-8 space-y-6 text-center border-l-4 border-l-[#111111]">
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#111111] text-white">
          <CheckCircle2 className="h-6 w-6" />
        </div>

        <div className="space-y-1.5">
          <h3 className="text-xl font-bold text-[#111111]">Registration Confirmed</h3>
          <p className="text-xs text-[#737373] max-w-sm mx-auto leading-relaxed">
            You are officially registered for <strong>{eventTitle}</strong>. A confirmation email with your event pass has been queued.
          </p>
        </div>

        <div className="border border-[#E5E5E5] bg-white p-6 max-w-sm mx-auto space-y-3 text-left">
          <div className="text-[10px] font-mono text-[#737373] uppercase tracking-wider">
            Registration Identifier
          </div>
          <div className="font-mono text-xl font-bold text-[#111111] tracking-wider">
            {successResult.registrationId}
          </div>
          <div className="pt-2 border-t border-[#E5E5E5] text-xs text-[#737373]">
            Check-in Code: <span className="font-mono font-bold text-[#111111]">{successResult.checkInCode}</span>
          </div>
        </div>

        <div className="pt-2">
          <Link
            href={`/lookup?id=${encodeURIComponent(successResult.registrationId)}&email=${encodeURIComponent(formData.email)}`}
            className="inline-flex items-center gap-1.5 bg-[#111111] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#262626] transition-colors rounded-sm shadow-sm"
          >
            <span>View Registration Pass</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  const handleCustomMultiSelectToggle = (key: string, option: string) => {
    const currentList: string[] = Array.isArray(customAnswers[key]) ? customAnswers[key] : [];
    const nextList = currentList.includes(option)
      ? currentList.filter((item) => item !== option)
      : [...currentList, option];
    setCustomAnswers({ ...customAnswers, [key]: nextList });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    setFieldErrors({});

    try {
      const res = await fetch(`/api/events/${eventId}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: formData.fullName,
          email: formData.email,
          college: formData.college,
          department: formData.department,
          yearOfStudy: formData.yearOfStudy,
          phone: formData.phone,
          customAnswers,
          bot_field: botField,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Registration submission failed. Please review your inputs.");
        if (data.fieldErrors) {
          setFieldErrors(data.fieldErrors);
        }
        return;
      }

      setSuccessResult({
        registrationId: data.registrationId,
        checkInCode: data.checkInCode,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to submit registration. Please check your network.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="editorial-card p-6 sm:p-8 space-y-6">
      <div className="space-y-1 border-b border-[#E5E5E5] pb-4">
        <h3 className="text-lg font-bold text-[#111111] tracking-tight">Participant Registration</h3>
        <p className="text-xs text-[#737373]">
          Reserve your seat for {eventTitle}. Authoritative registration ledger.
        </p>
      </div>

      {error && (
        <div className="border border-[#111111] bg-[#FAFAFA] p-3.5 text-xs text-[#111111] flex items-start gap-2.5 rounded-sm">
          <AlertCircle className="h-4 w-4 shrink-0 text-[#111111] mt-0.5" />
          <div className="leading-relaxed">{error}</div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Anti-bot honeypot field */}
        <div style={{ display: "none" }} aria-hidden="true">
          <input
            type="text"
            name="bot_field"
            value={botField}
            onChange={(e) => setBotField(e.target.value)}
            tabIndex={-1}
            autoComplete="off"
          />
        </div>

        {/* Full Name */}
        <div className="space-y-1">
          <label className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#111111]">
            Full Name <span className="text-[#111111] font-bold">*</span>
          </label>
          <input
            type="text"
            required
            placeholder="e.g. Anandha Krishnan"
            value={formData.fullName}
            onChange={(e) => {
              setFormData({ ...formData, fullName: e.target.value });
              if (fieldErrors.fullName) setFieldErrors({ ...fieldErrors, fullName: "" });
            }}
            className={`w-full h-10 px-3 text-xs text-[#111111] bg-white border rounded-sm outline-none transition-colors focus:border-[#111111] focus:ring-1 focus:ring-[#111111] ${
              fieldErrors.fullName ? "border-[#111111] bg-[#FAFAFA]" : "border-[#E5E5E5]"
            }`}
          />
          {fieldErrors.fullName && (
            <p className="text-[11px] text-[#111111] font-mono font-semibold">{fieldErrors.fullName}</p>
          )}
        </div>

        {/* Email Address */}
        <div className="space-y-1">
          <label className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#111111]">
            Institutional / Personal Email <span className="text-[#111111] font-bold">*</span>
          </label>
          <input
            type="email"
            required
            placeholder="name@svce.ac.in or name@example.com"
            value={formData.email}
            onChange={(e) => {
              setFormData({ ...formData, email: e.target.value });
              if (fieldErrors.email) setFieldErrors({ ...fieldErrors, email: "" });
            }}
            className={`w-full h-10 px-3 text-xs text-[#111111] bg-white border rounded-sm outline-none transition-colors focus:border-[#111111] focus:ring-1 focus:ring-[#111111] ${
              fieldErrors.email ? "border-[#111111] bg-[#FAFAFA]" : "border-[#E5E5E5]"
            }`}
          />
          {fieldErrors.email && (
            <p className="text-[11px] text-[#111111] font-mono font-semibold">{fieldErrors.email}</p>
          )}
        </div>

        {/* College */}
        <div className="space-y-1">
          <label className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#111111]">
            College / Institution <span className="text-[#111111] font-bold">*</span>
          </label>
          <input
            type="text"
            required
            value={formData.college}
            onChange={(e) => {
              setFormData({ ...formData, college: e.target.value });
              if (fieldErrors.college) setFieldErrors({ ...fieldErrors, college: "" });
            }}
            className={`w-full h-10 px-3 text-xs text-[#111111] bg-white border rounded-sm outline-none transition-colors focus:border-[#111111] focus:ring-1 focus:ring-[#111111] ${
              fieldErrors.college ? "border-[#111111] bg-[#FAFAFA]" : "border-[#E5E5E5]"
            }`}
          />
          {fieldErrors.college && (
            <p className="text-[11px] text-[#111111] font-mono font-semibold">{fieldErrors.college}</p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {/* Department */}
          <div className="space-y-1">
            <label className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#111111]">
              Department <span className="text-[#111111] font-bold">*</span>
            </label>
            <select
              value={formData.department}
              onChange={(e) => setFormData({ ...formData, department: e.target.value })}
              className="w-full h-10 px-3 text-xs text-[#111111] bg-white border border-[#E5E5E5] rounded-sm outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111]"
            >
              <option value="Computer Science & Engineering">Computer Science & Engineering</option>
              <option value="Information Technology">Information Technology</option>
              <option value="Artificial Intelligence & Data Science">AI & Data Science</option>
              <option value="Electronics & Communication">Electronics & Communication</option>
              <option value="Electrical & Electronics">Electrical & Electronics</option>
              <option value="Mechanical Engineering">Mechanical Engineering</option>
              <option value="Biotechnology">Biotechnology</option>
              <option value="Other">Other</option>
            </select>
          </div>

          {/* Year of Study */}
          <div className="space-y-1">
            <label className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#111111]">
              Year of Study <span className="text-[#111111] font-bold">*</span>
            </label>
            <select
              value={formData.yearOfStudy}
              onChange={(e) => setFormData({ ...formData, yearOfStudy: e.target.value })}
              className="w-full h-10 px-3 text-xs text-[#111111] bg-white border border-[#E5E5E5] rounded-sm outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111]"
            >
              <option value="1st Year">1st Year</option>
              <option value="2nd Year">2nd Year</option>
              <option value="3rd Year">3rd Year</option>
              <option value="4th Year">4th Year</option>
            </select>
          </div>
        </div>

        {/* Phone */}
        <div className="space-y-1">
          <label className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#111111]">
            Contact / WhatsApp Number
          </label>
          <input
            type="tel"
            placeholder="+91 98765 43210"
            value={formData.phone}
            onChange={(e) => {
              setFormData({ ...formData, phone: e.target.value });
              if (fieldErrors.phone) setFieldErrors({ ...fieldErrors, phone: "" });
            }}
            className={`w-full h-10 px-3 text-xs text-[#111111] bg-white border rounded-sm outline-none transition-colors focus:border-[#111111] focus:ring-1 focus:ring-[#111111] ${
              fieldErrors.phone ? "border-[#111111] bg-[#FAFAFA]" : "border-[#E5E5E5]"
            }`}
          />
          {fieldErrors.phone && (
            <p className="text-[11px] text-[#111111] font-mono font-semibold">{fieldErrors.phone}</p>
          )}
        </div>

        {/* Custom Dynamic Form Fields */}
        {formFields.map((field) => {
          if (["full_name", "email", "college", "department", "year_of_study", "phone"].includes(field.key)) {
            return null;
          }

          const hasFieldError = Boolean(fieldErrors[field.key]);
          const isMultiSelect = field.type === "multiselect" || field.type === "multi-select";

          return (
            <div key={field.id} className="space-y-1">
              <label className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#111111]">
                {field.label} {field.required && <span className="text-[#111111] font-bold">*</span>}
              </label>

              {/* Single Select */}
              {field.type === "select" && field.options ? (
                <select
                  value={customAnswers[field.key] || ""}
                  required={field.required}
                  onChange={(e) => {
                    setCustomAnswers({ ...customAnswers, [field.key]: e.target.value });
                    if (fieldErrors[field.key]) {
                      setFieldErrors({ ...fieldErrors, [field.key]: "" });
                    }
                  }}
                  className={`w-full h-10 px-3 text-xs text-[#111111] bg-white border rounded-sm outline-none transition-colors focus:border-[#111111] focus:ring-1 focus:ring-[#111111] ${
                    hasFieldError ? "border-[#111111] bg-[#FAFAFA]" : "border-[#E5E5E5]"
                  }`}
                >
                  <option value="">Select option...</option>
                  {field.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              ) : isMultiSelect && field.options ? (
                /* Multi Select Checkbox Options */
                <div className="space-y-1.5 p-3 border border-[#E5E5E5] bg-[#FAFAFA] rounded-sm">
                  {field.options.map((opt) => {
                    const selected = Array.isArray(customAnswers[field.key]) && customAnswers[field.key].includes(opt);
                    return (
                      <label key={opt} className="flex items-center gap-2.5 text-xs text-[#111111] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => handleCustomMultiSelectToggle(field.key, opt)}
                          className="h-3.5 w-3.5 accent-[#111111] rounded-sm"
                        />
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
              ) : field.type === "number" ? (
                /* Number Input */
                <input
                  type="number"
                  required={field.required}
                  placeholder={field.placeholder || "0"}
                  value={customAnswers[field.key] || ""}
                  onChange={(e) => {
                    setCustomAnswers({ ...customAnswers, [field.key]: e.target.value });
                    if (fieldErrors[field.key]) {
                      setFieldErrors({ ...fieldErrors, [field.key]: "" });
                    }
                  }}
                  className={`w-full h-10 px-3 text-xs text-[#111111] bg-white border rounded-sm outline-none transition-colors focus:border-[#111111] focus:ring-1 focus:ring-[#111111] ${
                    hasFieldError ? "border-[#111111] bg-[#FAFAFA]" : "border-[#E5E5E5]"
                  }`}
                />
              ) : (
                /* Generic Text/Email/Tel Input */
                <input
                  type={field.type === "email" ? "email" : field.type === "tel" ? "tel" : "text"}
                  required={field.required}
                  placeholder={field.placeholder || ""}
                  value={customAnswers[field.key] || ""}
                  onChange={(e) => {
                    setCustomAnswers({ ...customAnswers, [field.key]: e.target.value });
                    if (fieldErrors[field.key]) {
                      setFieldErrors({ ...fieldErrors, [field.key]: "" });
                    }
                  }}
                  className={`w-full h-10 px-3 text-xs text-[#111111] bg-white border rounded-sm outline-none transition-colors focus:border-[#111111] focus:ring-1 focus:ring-[#111111] ${
                    hasFieldError ? "border-[#111111] bg-[#FAFAFA]" : "border-[#E5E5E5]"
                  }`}
                />
              )}

              {/* Dynamic Custom Field Validation Error */}
              {hasFieldError && (
                <p className="text-[11px] text-[#111111] font-mono font-semibold">{fieldErrors[field.key]}</p>
              )}
            </div>
          );
        })}

        <div className="pt-2">
          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-[#111111] py-3 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#262626] disabled:opacity-50 transition-colors rounded-sm shadow-sm"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Processing Registration...</span>
              </>
            ) : (
              <span>Complete Registration</span>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
