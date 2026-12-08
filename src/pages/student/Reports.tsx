import { useState, useRef, useEffect } from "react";
import { 
  FileText, 
  History, 
  UploadCloud, 
  CheckCircle2, 
  X, 
  ChevronRight, 
  ArrowLeft,
  Info,
  Loader2,
  AlertTriangle,
  ShieldAlert,
  OctagonAlert,
  HelpCircle
} from "lucide-react";
import { BottomNav } from "@/components/BottomNav";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { submitIncidentReport, getMyIncidentReports } from "@/api/incidentApi";
import { getVehicleOptions, type VehicleOptions } from "@/api/vehicleApi";

interface Incident {
  id: string;
  reportId: string;
  title: string;
  type: string;
  vehicleType: string;
  brand?: string;
  color: string;
  model: string;
  plateNumber: string;
  dateTime: string;
  status: "In Progress" | "Resolved" | "Closed";
  image: string;
  description: string;
}

export default function Reports() {
  const currentUser = JSON.parse(localStorage.getItem("user") || "null");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const INCIDENT_DRAFT_KEY = `smartpark_draft_incident_report_${currentUser?.id || "guest"}`;

  const loadIncidentDraft = () => {
    try {
      const raw = localStorage.getItem(INCIDENT_DRAFT_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  };

  const initialDraft = loadIncidentDraft();

  // Active View Tab: 'main' (Home/Recent) o 'history' (Full History View)
  const [activeTab, setActiveTab] = useState<"main" | "history">("main");
  
  // History Filter State: 'All' | 'In Progress' | 'Resolved' | 'Closed'
  const [historyFilter, setHistoryFilter] = useState<string>("All");

  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [vehicleOptions, setVehicleOptions] = useState<VehicleOptions | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Fetch student's real reports from backend
  const fetchMyReports = async () => {
    try {
      setIsLoading(true);
      const res = await getMyIncidentReports();
      if (res.success && Array.isArray(res.reports)) {
        const mapped: Incident[] = res.reports.map((r) => ({
          id: r.id.toString(),
          reportId: r.referenceId,
          title: `${r.reportType} - ${r.vehicleType}`,
          type: r.reportType,
          vehicleType: r.vehicleType,
          brand: r.brand || "",
          color: r.color || "--",
          model: r.model || "--",
          plateNumber: r.plateNumber,
          dateTime: new Date(r.createdAt).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          }),
          status: r.status === "Reviewed" ? "Resolved" : r.status === "Rejected" ? "Closed" : "In Progress",
          image: r.evidenceImage || "",
          description: r.description,
        }));
        setIncidents(mapped);
      }
    } catch (err) {
      console.error("Failed to load user incident reports:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchOptions = async () => {
    try {
      const res = await getVehicleOptions();
      if (res.success && res.options) {
        setVehicleOptions(res.options);
      }
    } catch (err) {
      console.error("Failed to fetch vehicle options:", err);
    }
  };

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => {
    fetchMyReports();
    fetchOptions();
  }, []);

  // Modal States
  const [isNewReportOpen, setIsNewReportOpen] = useState<boolean>(Boolean(initialDraft?.isOpen));
  const [isSuccessOpen, setIsSuccessOpen] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  
  // Selected Item for Details or Success Receipt
  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);

  // Form Fields & Errors
  const [formData, setFormData] = useState(() => {
    const saved = initialDraft?.formData;
    const savedReportType =
      saved?.reportType && saved.reportType !== "Minor Scratch / Damage"
        ? saved.reportType
        : "Blocking Parking Space";
    return {
      vehicleType: saved?.vehicleType || "Car",
      brand: saved?.brand || "",
      model: saved?.model || "",
      color: saved?.color || "",
      plateNumber: saved?.plateNumber || "",
      reportType: savedReportType,
      description: saved?.description || "",
      photo: null as File | null,
      photoPreview: saved?.photoPreview || "",
    };
  });

  const [isOtherBrand, setIsOtherBrand] = useState<boolean>(Boolean(initialDraft?.isOtherBrand));
  const [isOtherModel, setIsOtherModel] = useState<boolean>(Boolean(initialDraft?.isOtherModel));
  const [isOtherColor, setIsOtherColor] = useState<boolean>(Boolean(initialDraft?.isOtherColor));

  // Persist form draft across browser refreshes
  useEffect(() => {
    const payload = {
      isOpen: isNewReportOpen,
      formData: {
        vehicleType: formData.vehicleType,
        brand: formData.brand,
        model: formData.model,
        color: formData.color,
        plateNumber: formData.plateNumber,
        reportType: formData.reportType,
        description: formData.description,
        photoPreview: formData.photoPreview,
      },
      isOtherBrand,
      isOtherModel,
      isOtherColor,
    };
    try {
      localStorage.setItem(INCIDENT_DRAFT_KEY, JSON.stringify(payload));
    } catch {
      try {
        localStorage.setItem(
          INCIDENT_DRAFT_KEY,
          JSON.stringify({ ...payload, formData: { ...payload.formData, photoPreview: "" } })
        );
      } catch {
        // Ignore storage errors if quota is completely full
      }
    }
  }, [INCIDENT_DRAFT_KEY, isNewReportOpen, formData, isOtherBrand, isOtherModel, isOtherColor]);

  const [formErrors, setFormErrors] = useState<{ [key: string]: string }>({});

  // Dynamic dropdown options based on selected vehicleType and vehicleOptions
  const activeBrandOptions = formData.vehicleType === "Motorcycle"
    ? (vehicleOptions?.motorcycles || [])
    : (vehicleOptions?.cars || []);

  const activeBrandNames = activeBrandOptions.map((b) => b.brand);

  const selectedBrandEntry = activeBrandOptions.find(
    (b) => b.brand.toLowerCase() === formData.brand.toLowerCase()
  );

  const activeModelNames = selectedBrandEntry?.models || [];
  const activeColorNames = vehicleOptions?.colors || [
    "White", "Black", "Silver", "Gray", "Red", "Blue", "Green", "Yellow", "Brown", "Orange", "Gold", "Maroon"
  ];

  // Handle File Upload Change (Convert to base64 Data URL for persistent backend storage)
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please select a valid image file (JPG, PNG, WebP).");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      alert("File size exceeds 10MB limit.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX_SIZE = 800;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_SIZE) {
            height *= MAX_SIZE / width;
            width = MAX_SIZE;
          }
        } else {
          if (height > MAX_SIZE) {
            width *= MAX_SIZE / height;
            height = MAX_SIZE;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressedBase64 = canvas.toDataURL("image/jpeg", 0.85);
          setFormData((prev) => ({
            ...prev,
            photo: file,
            photoPreview: compressedBase64,
          }));
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);

    if (formErrors.photo) {
      const updatedErrors = { ...formErrors };
      delete updatedErrors.photo;
      setFormErrors(updatedErrors);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: { [key: string]: string } = {};

    if (!formData.vehicleType) errors.vehicleType = "Vehicle type is required.";
    if (!formData.brand.trim()) errors.brand = "Brand is required.";
    if (!formData.model.trim()) errors.model = "Model is required.";
    if (!formData.color.trim()) errors.color = "Color is required.";
    if (!formData.plateNumber.trim()) errors.plateNumber = "Plate number is required.";
    if (!formData.reportType) errors.reportType = "Report type is required.";
    if (!formData.description.trim()) errors.description = "Incident description is required.";
    if (!formData.photo && !formData.photoPreview) errors.photo = "Photo evidence is required.";

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await submitIncidentReport({
        vehicleType: formData.vehicleType,
        brand: formData.brand.trim(),
        model: formData.model.trim(),
        color: formData.color.trim(),
        plateNumber: formData.plateNumber.trim(),
        reportType: formData.reportType,
        description: formData.description.trim(),
        evidenceImage: formData.photoPreview || null,
      });

      if (res.success && res.incident) {
        const created = res.incident;
        const newInc: Incident = {
          id: created.id.toString(),
          reportId: created.referenceId,
          title: `${created.reportType} - ${created.vehicleType}`,
          type: created.reportType,
          vehicleType: created.vehicleType,
          brand: created.brand || formData.brand,
          color: created.color || "--",
          model: created.model || "--",
          plateNumber: created.plateNumber,
          dateTime: new Date(created.createdAt).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          }),
          status: "In Progress",
          image: created.evidenceImage || formData.photoPreview,
          description: created.description,
        };

        setIncidents((prev) => [newInc, ...prev]);
        setSelectedIncident(newInc);
        setIsNewReportOpen(false);
        localStorage.removeItem(INCIDENT_DRAFT_KEY);
        setFormData({
          vehicleType: "Car",
          brand: "",
          model: "",
          color: "",
          plateNumber: "",
          reportType: "Blocking Parking Space",
          description: "",
          photo: null,
          photoPreview: "",
        });
        setIsOtherBrand(false);
        setIsOtherModel(false);
        setIsOtherColor(false);
        setIsSuccessOpen(true);
        setFormErrors({});
      }
    } catch (err: any) {
      alert(err.response?.data?.message || "Failed to submit incident report.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filtered list for History View
  const filteredIncidents = incidents.filter((item) => {
    if (historyFilter === "All") return true;
    return item.status === historyFilter;
  });

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 font-sans pb-32 transition-colors duration-300">
      {/* Hidden File Input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/png, image/jpeg, image/webp"
        className="hidden"
      />

      {/* Top Header */}
      <Header currentUser={currentUser} />

      {/* Main Content Area */}
      <main className="mx-auto max-w-5xl p-4 sm:p-8 space-y-6">
        
        {/* BANNER HEADER */}
        {activeTab === "main" ? (
          <div className="rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xs transition-colors duration-300">
            <h1 className="font-poppins text-xl sm:text-2xl font-extrabold text-[#0053CC] dark:text-blue-400">  
              Incident Report
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Report accidents, damages, or safety concerns directly to fleet supervisors and receive official digital receipts.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xs space-y-4 transition-colors duration-300">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setActiveTab("main")}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer shrink-0"
                title="Back to Summary"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div>
                <h1 className="font-poppins text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                  Incident History
                </h1>
                <p className="text-[11px] text-slate-400">
                  Report accidents, damages, or safety concerns directly to fleet supervisors and receive official digital receipts.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* TOP ACTION CARDS (Report New Incident / View History) */}
        {activeTab === "main" && (
          <div className="rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 sm:p-6 shadow-xs transition-colors duration-300">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              
              {/* Card 1: Report New Incident */}
              <button
                type="button"
                onClick={() => setIsNewReportOpen(true)}
                className="flex items-center gap-4 p-5 rounded-2xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/40 hover:bg-blue-100/80 dark:hover:bg-blue-900/60 transition-all text-left cursor-pointer group"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md shrink-0">
                  <FileText className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-sm group-hover:text-[#0053CC] dark:group-hover:text-blue-400 transition-colors">
                    Report New Incident
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Provide the exact time and place.
                  </p>
                </div>
              </button>

              {/* Card 2: View History */}
              <button
                type="button"
                onClick={() => setActiveTab("history")}
                className="flex items-center gap-4 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all text-left cursor-pointer group"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                  <History className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-sm group-hover:text-[#0053CC] dark:group-hover:text-blue-400 transition-colors">
                    View History
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Manage incident history.
                  </p>
                </div>
              </button>

            </div>
          </div>
        )}

        {/* ----------------- TAB CONTENT 1: MAIN RECENT REPORTS ----------------- */}
        {activeTab === "main" && (
          <div className="rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-xs transition-colors duration-300">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-poppins text-base font-bold text-slate-900 dark:text-white">
                Recent reports
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab("history")}
                className="bg-[#0053CC] px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-700 transition-colors w-fit shadow-xs rounded-xl cursor-pointer"
              >
                View All
              </button>
            </div>

            {isLoading ? (
              <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin text-[#0053CC]" />
                <span>Loading reports...</span>
              </div>
            ) : incidents.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                No incident reports submitted yet.
              </div>
            ) : (
              <div className="space-y-3">
                {incidents.slice(0, 3).map((item) => (
                  <div
                    key={item.id}
                    onClick={() => {
                      setSelectedIncident(item);
                      setIsDetailsOpen(true);
                    }}
                    className="flex items-center justify-between p-3.5 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-100/80 dark:hover:bg-slate-800/80 transition-all cursor-pointer group"
                  >
                  <div className="flex items-center gap-3.5">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.title}
                        className="h-14 w-16 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                    ) : (
                      <div className="h-14 w-16 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 shrink-0">
                        <FileText className="h-5 w-5" />
                      </div>
                    )}
                    <div>
                      <h4 className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm group-hover:text-[#0053CC] dark:group-hover:text-blue-400 transition-colors">
                        {item.title}
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {item.dateTime}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-medium">
                        Plate No. <span className="text-slate-700 dark:text-slate-300">{item.plateNumber}</span> • {item.vehicleType}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`px-3 py-1 rounded-full text-[10px] font-bold ${
                        item.status === "In Progress"
                          ? "bg-amber-100/80 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400"
                          : item.status === "Resolved"
                          ? "bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400"
                          : "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      {item.status}
                    </span>
                    <ChevronRight className="h-4 w-4 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

        {/* ----------------- TAB CONTENT 2: INCIDENT HISTORY WITH FILTER ----------------- */}
        {activeTab === "history" && (
          <div className="space-y-6">
            
            {/* Filter Pill Tabs */}
            <div className="flex items-center justify-end overflow-x-auto pb-1">
              <div className="flex items-center gap-2">
                {["All", "In Progress", "Resolved", "Closed"].map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setHistoryFilter(tab)}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      historyFilter === tab
                        ? "bg-[#0053CC] text-white shadow-xs"
                        : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {/* List */}
            <div className="space-y-3">
              {filteredIncidents.length === 0 ? (
                <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-2xl border-2 border-slate-300 dark:border-slate-700 shadow-xs">
                  <p className="text-xs text-slate-400">No incident reports found for this status.</p>
                </div>
              ) : (
                filteredIncidents.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => {
                      setSelectedIncident(item);
                      setIsDetailsOpen(true);
                    }}
                    className="flex items-center justify-between p-4 rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-all cursor-pointer shadow-xs group"
                  >
                    <div className="flex items-center gap-4">
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.title}
                          className="h-14 w-16 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                        />
                      ) : (
                        <div className="h-14 w-16 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 shrink-0">
                          <FileText className="h-5 w-5" />
                        </div>
                      )}
                      <div>
                        <h4 className="font-bold text-slate-900 dark:text-white text-sm group-hover:text-[#0053CC] dark:group-hover:text-blue-400 transition-colors">
                          {item.title}
                        </h4>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {item.dateTime}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-medium">
                          Plate No. <span className="text-slate-700 dark:text-slate-300">{item.plateNumber}</span> • {item.vehicleType}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`px-3 py-1 rounded-full text-[10px] font-bold ${
                        item.status === "In Progress"
                          ? "bg-amber-100/80 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400"
                          : item.status === "Resolved"
                          ? "bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                ))
              )}
            </div>

          </div>
        )}

      </main>

      {/* ----------------- MODAL 1: NEW INCIDENT REPORT FORM (WIDE LANDSCAPE LAYOUT) ----------------- */}
      {isNewReportOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-xs p-2 sm:p-4">
          <div className="w-full max-w-lg md:max-w-xl rounded-2xl bg-white dark:bg-slate-900 p-4 sm:p-6 shadow-2xl border border-slate-100 dark:border-slate-800 animate-in fade-in zoom-in-95 max-h-[90vh] overflow-hidden flex flex-col">
            
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/50 text-[#0053CC] dark:text-blue-400">
                  <FileText className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-poppins text-base font-bold text-slate-900 dark:text-white">New Incident Report</h3>
                  <p className="text-[11px] text-slate-400">Fill in the report details below.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsNewReportOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4 pt-3 overflow-y-auto flex-1 pr-1">
              
              {/* TWO COLUMN WIDE LAYOUT FOR FORM FIELDS */}
              <div className="grid grid-cols-2 gap-3">
                
                {/* Vehicle Type */}
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Vehicle Type<span className="text-red-500 ml-0.5">*</span>
                  </Label>
                  <CustomSelect
                    value={formData.vehicleType}
                    onChange={(val) => {
                      setFormData({ ...formData, vehicleType: val, brand: "", model: "" });
                      setIsOtherBrand(false);
                      setIsOtherModel(false);
                    }}
                    options={[
                      { value: "Car", label: "Car" },
                      { value: "Motorcycle", label: "Motorcycle" },
                    ]}
                    placeholder="Select Vehicle Type"
                    searchable={false}
                    className="h-10"
                    error={!!formErrors.vehicleType}
                  />
                  {formErrors.vehicleType && <span className="text-[10px] text-red-500 font-medium">{formErrors.vehicleType}</span>}
                </div>

                {/* Plate Number */}
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Plate Number<span className="text-red-500 ml-0.5">*</span>
                  </Label>
                  <Input
                    value={formData.plateNumber}
                    onChange={(e) => setFormData({ ...formData, plateNumber: e.target.value.toUpperCase() })}
                    className="h-10 rounded-xl text-xs uppercase"
                    placeholder="e.g. ABC 1234"
                  />
                  {formErrors.plateNumber && <span className="text-[10px] text-red-500 font-medium">{formErrors.plateNumber}</span>}
                </div>

                {/* Cascading Brand */}
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Brand<span className="text-red-500 ml-0.5">*</span>
                  </Label>
                  {isOtherBrand ? (
                    <div className="relative">
                      <Input
                        autoFocus
                        placeholder="Type custom brand"
                        value={formData.brand}
                        onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                        className="h-10 rounded-xl text-xs pr-16"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setIsOtherBrand(false);
                          setIsOtherModel(false);
                          setFormData({ ...formData, brand: "", model: "" });
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-[#0053CC] dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        ← Back
                      </button>
                    </div>
                  ) : (
                    <CustomSelect
                      value={activeBrandNames.includes(formData.brand) ? formData.brand : (formData.brand ? "Other" : "")}
                      onChange={(val) => {
                        if (val === "Other") {
                          setIsOtherBrand(true);
                          setFormData({ ...formData, brand: "", model: "" });
                        } else {
                          setIsOtherBrand(false);
                          setFormData({ ...formData, brand: val, model: "" });
                        }
                        setIsOtherModel(false);
                      }}
                      options={[
                        ...activeBrandNames.map((b) => ({ value: b, label: b })),
                        { value: "Other", label: "Other (Custom Brand)", isSpecial: true },
                      ]}
                      placeholder="Select Brand"
                      searchPlaceholder="Search brand (e.g. Toyota, Honda)..."
                      className="h-10"
                      error={!!formErrors.brand}
                    />
                  )}
                  {formErrors.brand && <span className="text-[10px] text-red-500 font-medium">{formErrors.brand}</span>}
                </div>

                {/* Cascading Model */}
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Model<span className="text-red-500 ml-0.5">*</span>
                  </Label>
                  {isOtherModel ? (
                    <div className="relative">
                      <Input
                        autoFocus
                        placeholder="Type custom model"
                        value={formData.model}
                        onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                        className="h-10 rounded-xl text-xs pr-16"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setIsOtherModel(false);
                          setFormData({ ...formData, model: "" });
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-[#0053CC] dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        ← Back
                      </button>
                    </div>
                  ) : (
                    <CustomSelect
                      value={activeModelNames.includes(formData.model) ? formData.model : (formData.model ? "Other" : "")}
                      onChange={(val) => {
                        if (val === "Other") {
                          setIsOtherModel(true);
                          setFormData({ ...formData, model: "" });
                        } else {
                          setIsOtherModel(false);
                          setFormData({ ...formData, model: val });
                        }
                      }}
                      options={[
                        ...activeModelNames.map((m) => ({ value: m, label: m })),
                        { value: "Other", label: "Other (Custom Model)", isSpecial: true },
                      ]}
                      placeholder={formData.brand ? "Select Model" : "Select Brand First"}
                      disabled={!formData.brand && !isOtherBrand}
                      searchPlaceholder="Search model (e.g. Vios, Civic)..."
                      className="h-10"
                      error={!!formErrors.model}
                    />
                  )}
                  {formErrors.model && <span className="text-[10px] text-red-500 font-medium">{formErrors.model}</span>}
                </div>

                {/* Color */}
                <div className="space-y-1 col-span-2">
                  <Label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Color<span className="text-red-500 ml-0.5">*</span>
                  </Label>
                  {isOtherColor ? (
                    <div className="relative">
                      <Input
                        autoFocus
                        placeholder="Type custom color"
                        value={formData.color}
                        onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                        className="h-10 rounded-xl text-xs pr-16"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setIsOtherColor(false);
                          setFormData({ ...formData, color: "" });
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-[#0053CC] dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        ← Back
                      </button>
                    </div>
                  ) : (
                    <CustomSelect
                      value={activeColorNames.includes(formData.color) ? formData.color : (formData.color ? "Other" : "")}
                      onChange={(val) => {
                        if (val === "Other") {
                          setIsOtherColor(true);
                          setFormData({ ...formData, color: "" });
                        } else {
                          setIsOtherColor(false);
                          setFormData({ ...formData, color: val });
                        }
                      }}
                      options={[
                        ...activeColorNames.map((c) => ({ value: c, label: c })),
                        { value: "Other", label: "Other (Custom Color)", isSpecial: true },
                      ]}
                      placeholder="Select Color"
                      isColorSelect={true}
                      searchPlaceholder="Search color..."
                      className="h-10"
                      error={!!formErrors.color}
                    />
                  )}
                  {formErrors.color && <span className="text-[10px] text-red-500 font-medium">{formErrors.color}</span>}
                </div>

              </div>

              {/* Report Type */}
              <div className="space-y-1 pt-1">
                <Label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Report Type<span className="text-red-500 ml-0.5">*</span>
                </Label>
                <CustomSelect
                  value={formData.reportType}
                  onChange={(val) => setFormData({ ...formData, reportType: val })}
                  options={[
                    { value: "Illegal / Improper Parking", label: "Illegal / Improper Parking", icon: <AlertTriangle className="w-3.5 h-3.5 text-amber-500" /> },
                    { value: "Blocking Parking Space", label: "Blocking Parking Space", icon: <ShieldAlert className="w-3.5 h-3.5 text-rose-500" /> },
                    { value: "Obstructing Driveway", label: "Obstructing Driveway", icon: <OctagonAlert className="w-3.5 h-3.5 text-orange-500" /> },
                    { value: "Others", label: "Others", icon: <HelpCircle className="w-3.5 h-3.5 text-slate-500" /> },
                  ]}
                  placeholder="Select Report Type"
                  searchable={false}
                  className="h-10"
                  error={!!formErrors.reportType}
                />
                {formErrors.reportType && <span className="text-[10px] text-red-500 font-medium">{formErrors.reportType}</span>}
              </div>

              {/* Description Field */}
              <div className="space-y-1 pt-1">
                <Label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Description / Incident Details<span className="text-red-500 ml-0.5">*</span>
                </Label>
                <textarea
                  rows={3}
                  value={formData.description}
                  onChange={(e) => {
                    setFormData({ ...formData, description: e.target.value });
                    if (formErrors.description) {
                      setFormErrors({ ...formErrors, description: "" });
                    }
                  }}
                  placeholder="Provide detailed description of the incident, parking slot location, or damage noticed..."
                  className={`w-full rounded-xl border bg-white dark:bg-slate-800 p-3 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-[#0053CC] resize-none ${
                    formErrors.description
                      ? "border-red-400 focus:border-red-500"
                      : "border-slate-300 dark:border-slate-700"
                  }`}
                />
                {formErrors.description && (
                  <span className="text-[10px] text-red-500 font-medium">{formErrors.description}</span>
                )}
              </div>

              {/* Upload Photo Evidence Section (Functional) */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold text-slate-900 dark:text-white">
                    Upload Photo Evidence <span className="text-red-500">*</span>
                  </Label>
                  {formData.photo && (
                    <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" /> File attached
                    </span>
                  )}
                </div>

                <div 
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-2xl p-5 text-center transition-colors bg-slate-50/50 dark:bg-slate-800/30 cursor-pointer ${
                    formErrors.photo 
                      ? "border-red-400 bg-red-50/20" 
                      : formData.photoPreview 
                      ? "border-emerald-500 bg-emerald-50/10" 
                      : "border-slate-300 dark:border-slate-700 hover:border-[#0053CC] dark:hover:border-blue-400"
                  }`}
                >
                  {formData.photoPreview ? (
                    <div className="flex items-center justify-center gap-4">
                      <img 
                        src={formData.photoPreview} 
                        alt="Evidence preview" 
                        className="h-16 w-20 rounded-xl object-cover border border-slate-300 shadow-xs" 
                      />
                      <div className="text-left">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate max-w-55">
                          {formData.photo?.name || "Uploaded Image"}
                        </p>
                        <p className="text-[10px] text-slate-400 mt-0.5">Click to change photo</p>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <UploadCloud className="h-7 w-7 text-slate-400 mx-auto mb-1.5" />
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        Click to upload or drag photo here
                      </p>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        PNG, JPG or WebP formats accepted (Max 10MB)
                      </p>
                    </div>
                  )}
                </div>
                {formErrors.photo && <span className="text-[10px] text-red-500 font-medium">{formErrors.photo}</span>}
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-2 pt-2 shrink-0 bg-white dark:bg-slate-900 pb-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsNewReportOpen(false)}
                  className="h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-xs font-semibold text-[#0053CC] dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-11 rounded-xl bg-[#0053CC] hover:bg-[#0042A5] text-white font-semibold text-xs transition-all shadow-sm cursor-pointer disabled:opacity-60 flex items-center justify-center gap-1.5"
                >
                  {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{isSubmitting ? "Submitting..." : "Submit Report"}</span>
                </Button>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* ----------------- MODAL 2: INCIDENT REPORT SUBMITTED RECEIPT ----------------- */}
      {isSuccessOpen && selectedIncident && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-[28px] bg-white dark:bg-slate-900 p-6 sm:p-8 text-center shadow-2xl border border-slate-100 dark:border-slate-800 animate-in fade-in zoom-in-95">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-500">
              <CheckCircle2 className="h-6 w-6" />
            </div>

            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Incident Report Submitted!</h3>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Your report has been successfully submitted. We&apos;ll review it and take appropriate action.
            </p>

            {/* Receipt Summary Box */}
            <div className="mt-4 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 space-y-2 text-left text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400 font-medium">Report ID</span>
                <span className="font-bold text-slate-900 dark:text-white">{selectedIncident.reportId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 font-medium">Incident Type</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedIncident.type}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 font-medium">Plate Number</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedIncident.plateNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 font-medium">Date and Time</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedIncident.dateTime}</span>
              </div>
            </div>

            <Button
              type="button"
              onClick={() => setIsSuccessOpen(false)}
              className="mt-6 w-full h-11 rounded-xl bg-[#0053CC] hover:bg-[#0042A5] text-white font-semibold text-xs shadow-sm cursor-pointer"
            >
              OK
            </Button>
          </div>
        </div>
      )}

      {/* ----------------- MODAL 3: INCIDENT DETAILS MODAL ----------------- */}
      {isDetailsOpen && selectedIncident && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-[28px] bg-white dark:bg-slate-900 p-6 shadow-2xl border border-slate-100 dark:border-slate-800 animate-in fade-in zoom-in-95 space-y-4">
            
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                Incident Details
              </h3>
              <button
                type="button"
                onClick={() => setIsDetailsOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Evidence Image */}
            {selectedIncident.image ? (
              <img
                src={selectedIncident.image}
                alt="Evidence"
                className="w-full h-48 rounded-2xl object-cover border border-slate-200 dark:border-slate-800"
              />
            ) : (
              <div className="w-full h-36 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 flex flex-col items-center justify-center text-slate-400 gap-1.5">
                <FileText className="h-6 w-6" />
                <span className="text-xs font-medium">No photo evidence attached</span>
              </div>
            )}

            {/* Title & Report ID */}
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-base dark:text-white">
                  {selectedIncident.type}
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  📅 {selectedIncident.dateTime}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-medium">
                  🚘 Plate No. {selectedIncident.plateNumber} • {selectedIncident.vehicleType}
                </p>
              </div>

              <span className="text-[10px] font-extrabold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg uppercase tracking-wider">
                #{selectedIncident.reportId}
              </span>
            </div>

            {/* Description */}
            <div className="space-y-1">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Description</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                {selectedIncident.description}
              </p>
            </div>

            {/* Notice Box */}
            <div
              className={`flex items-center gap-2.5 p-3 rounded-2xl border text-xs ${
                selectedIncident.status === "Resolved"
                  ? "bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-200/60 dark:border-emerald-900/40 text-emerald-700 dark:text-emerald-300"
                  : selectedIncident.status === "Closed"
                  ? "bg-slate-100/80 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                  : "bg-blue-50/70 dark:bg-blue-950/40 border-blue-200/60 dark:border-blue-900/40 text-blue-700 dark:text-blue-300"
              }`}
            >
              <Info
                className={`h-4 w-4 shrink-0 ${
                  selectedIncident.status === "Resolved"
                    ? "text-emerald-600 dark:text-emerald-400"
                    : selectedIncident.status === "Closed"
                    ? "text-slate-500 dark:text-slate-400"
                    : "text-[#0053CC] dark:text-blue-400"
                }`}
              />
              <p className="text-[11px] leading-tight font-medium">
                {selectedIncident.status === "Resolved"
                  ? "This incident report has been reviewed and verified by campus administration."
                  : selectedIncident.status === "Closed"
                  ? "This incident report has been reviewed and closed by campus administration."
                  : "This incident is currently under review. We'll update you once there's a new status."}
              </p>
            </div>

          </div>
        </div>
      )}

      {/* Bottom Navigation */}
      <BottomNav />
    </div>
  );
}