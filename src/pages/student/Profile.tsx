import { useState, useEffect, useRef } from "react";
import { 
  User, 
  Mail, 
  CreditCard, 
  Phone, 
  Calendar, 
  Lock, 
  ChevronRight, 
  ArrowLeft, 
  Camera, 
  CheckCircle2, 
  Eye, 
  EyeOff, 
  AlertTriangle,
  Edit2
} from "lucide-react";
import { BottomNav } from "@/components/BottomNav";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateUserProfile, changePassword, getCurrentUser, type User as ApiUser } from "@/pages/auth/api/authApi";

const DEFAULT_AVATAR = "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=300";

const formatTimestamp = (date: string | Date | undefined): string => {
  if (!date) return "Never";
  try {
    const d = typeof date === "string" ? new Date(date) : date;
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "numeric",
      hour12: true,
    }).format(d);
  } catch {
    return "Never";
  }
};

const extractPhDigits = (phoneStr?: string | null): string => {
  if (!phoneStr) return "";
  let clean = phoneStr.replace(/\D/g, "");
  if (clean.startsWith("63")) clean = clean.slice(2);
  if (clean.startsWith("0")) clean = clean.slice(1);
  return clean.slice(0, 10);
};

interface ProfileFormState {
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  schoolId: string;
  phoneNumber: string;
  campus: string;
  accountStatus: string;
  yearRegistered: string;
  lastPasswordUpdate: string;
  avatar: string | null;
}

export default function Profile() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [currentUser, setCurrentUser] = useState<ApiUser | null>(() => JSON.parse(localStorage.getItem("user") || "null"));

  // View States: 'main' | 'edit-profile' | 'change-password'
  const [viewState, setViewState] = useState<"main" | "edit-profile" | "change-password">("main");

  // Profile Data State
  const [profileData, setProfileData] = useState<ProfileFormState>({
    firstName: currentUser?.firstName || "",
    lastName: currentUser?.lastName || "",
    fullName: currentUser ? `${currentUser.firstName || ""} ${currentUser.lastName || ""}`.trim() || "User" : "User",
    email: currentUser?.email || "",
    schoolId: currentUser?.schoolId || "",
    phoneNumber: currentUser?.phone || "",
    campus: "San Bartolome Campus",
    accountStatus: currentUser?.accountStatus || "Active",
    yearRegistered: currentUser?.createdAt ? new Date(currentUser.createdAt).getFullYear().toString() : "2026",
    lastPasswordUpdate: currentUser?.updatedAt ? formatTimestamp(currentUser.updatedAt) : "Never",
    avatar: currentUser?.avatar || DEFAULT_AVATAR
  });

  // Fetch fresh user data on mount
  useEffect(() => {
    const fetchFreshUserData = async () => {
      try {
        const response = await getCurrentUser();
        if (response && response.user) {
          const freshUser = response.user;
          localStorage.setItem("user", JSON.stringify(freshUser));
          setCurrentUser(freshUser);

          const firstName = freshUser.firstName || "";
          const lastName = freshUser.lastName || "";
          const fullName = `${firstName} ${lastName}`.trim() || "User";
          const regYear = freshUser.createdAt ? new Date(freshUser.createdAt).getFullYear().toString() : "2026";
          const lastUpdated = freshUser.updatedAt ? formatTimestamp(freshUser.updatedAt) : "Never";

          setProfileData((prev) => ({
            ...prev,
            firstName,
            lastName,
            fullName,
            email: freshUser.email || prev.email,
            schoolId: freshUser.schoolId || prev.schoolId,
            phoneNumber: freshUser.phone || "",
            accountStatus: freshUser.accountStatus || "Active",
            yearRegistered: regYear,
            lastPasswordUpdate: lastUpdated,
            avatar: freshUser.avatar || DEFAULT_AVATAR,
          }));

          setEditForm((prev) => ({
            ...prev,
            firstName,
            lastName,
            fullName,
            email: freshUser.email || prev.email,
            schoolId: freshUser.schoolId || prev.schoolId,
            phoneNumber: extractPhDigits(freshUser.phone),
            avatar: freshUser.avatar || null,
          }));
        }
      } catch (err) {
        console.warn("Could not fetch fresh user from /me, using stored user:", err);
      }
    };

    fetchFreshUserData();
  }, []);

  // Loading states
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [pwApiErrorMessage, setPwApiErrorMessage] = useState("");
  const [phoneError, setPhoneError] = useState<string | null>(null);

  // Edit Profile Form State
  const [editForm, setEditForm] = useState<ProfileFormState>({ ...profileData });

  // Phone input handler with filtering (10 digits starting with 9)
  const handlePhoneChange = (val: string) => {
    let cleaned = val.replace(/\D/g, "");
    if (cleaned.startsWith("63")) cleaned = cleaned.slice(2);
    if (cleaned.startsWith("0")) cleaned = cleaned.slice(1);
    if (cleaned.length > 0 && cleaned[0] !== "9") return;
    cleaned = cleaned.slice(0, 10);
    
    setEditForm((prev) => ({ ...prev, phoneNumber: cleaned }));
    if (phoneError) setPhoneError(null);
  };

  // Canvas-based image compression
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please select a valid image file (PNG, JPG, JPEG).");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert("File size exceeds 5MB limit.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX_SIZE = 500;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_SIZE) {
            height = Math.round((height * MAX_SIZE) / width);
            width = MAX_SIZE;
          }
        } else {
          if (height > MAX_SIZE) {
            width = Math.round((width * MAX_SIZE) / height);
            height = MAX_SIZE;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressedBase64 = canvas.toDataURL("image/jpeg", 0.85);

          setEditForm((prev) => ({ ...prev, avatar: compressedBase64 }));
          if (viewState === "main") {
            setViewState("edit-profile");
          }
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: ""
  });
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [pwErrors, setPwErrors] = useState<{ [key: string]: string }>({});

  // Modal States
  const [isProfileSuccessOpen, setIsProfileSuccessOpen] = useState(false);
  const [isPwSuccessOpen, setIsPwSuccessOpen] = useState(false);
  const [isPwErrorOpen, setIsPwErrorOpen] = useState(false);

  // Password Requirements Check
  const pwRequirements = {
    length: passwordForm.newPassword.length >= 8,
    uppercase: /[A-Z]/.test(passwordForm.newPassword),
    specialOrNumber: /[0-9!@#$%^&*]/.test(passwordForm.newPassword)
  };

  // Submit Profile Changes
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!editForm.firstName || !editForm.firstName.trim()) {
      alert("First name is required.");
      return;
    }
    if (!editForm.lastName || !editForm.lastName.trim()) {
      alert("Last name is required.");
      return;
    }

    if (editForm.phoneNumber && editForm.phoneNumber.trim() !== "") {
      if (editForm.phoneNumber.length !== 10 || !editForm.phoneNumber.startsWith("9")) {
        setPhoneError("Phone number must be exactly 10 digits starting with 9.");
        return;
      }
    }
    
    setPhoneError(null);
    setIsSavingProfile(true);

    try {
      const res = await updateUserProfile({
        phone: editForm.phoneNumber.trim() ? `0${editForm.phoneNumber.trim()}` : null,
        firstName: editForm.firstName.trim(),
        lastName: editForm.lastName.trim(),
        avatar: editForm.avatar
      });

      if (res.success) {
        if (res.token) {
          localStorage.setItem("token", res.token);
        }
        const updatedFullName = `${res.user.firstName} ${res.user.lastName}`.trim();

        setProfileData((prev) => ({
          ...prev,
          firstName: res.user.firstName,
          lastName: res.user.lastName,
          fullName: updatedFullName,
          phoneNumber: res.user.phone || "",
          avatar: res.user.avatar || DEFAULT_AVATAR,
        }));

        setEditForm((prev) => ({
          ...prev,
          firstName: res.user.firstName,
          lastName: res.user.lastName,
          fullName: updatedFullName,
          phoneNumber: extractPhDigits(res.user.phone),
          avatar: res.user.avatar || null,
        }));

        const updatedUser = {
          ...currentUser,
          firstName: res.user.firstName,
          lastName: res.user.lastName,
          phone: res.user.phone,
          avatar: res.user.avatar
        };
        localStorage.setItem("user", JSON.stringify(updatedUser));
        setCurrentUser(updatedUser as ApiUser);

        window.dispatchEvent(new Event("userProfileUpdated"));
        window.dispatchEvent(new Event("storage"));

        setIsProfileSuccessOpen(true);
      }
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      const msg = error.response?.data?.message || "Failed to update profile. Please try again.";
      alert(msg);
    } finally {
      setIsSavingProfile(false);
    }
  };

  // Submit Password Change
  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: { [key: string]: string } = {};

    if (!passwordForm.currentPassword) {
      errors.currentPassword = "Current password is required.";
    }
    if (!passwordForm.newPassword) {
      errors.newPassword = "New password is required.";
    } else if (!pwRequirements.length || !pwRequirements.uppercase || !pwRequirements.specialOrNumber) {
      errors.newPassword = "Password does not meet requirements.";
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      errors.confirmPassword = "Passwords do not match.";
    }

    if (Object.keys(errors).length > 0) {
      setPwErrors(errors);
      return;
    }

    setPwErrors({});
    setIsSavingPassword(true);
    setPwApiErrorMessage("");

    try {
      const res = await changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword
      });

      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      const updatedTimestamp = res?.updatedAt ? formatTimestamp(res.updatedAt) : formatTimestamp(new Date());
      setProfileData((prev) => ({ ...prev, lastPasswordUpdate: updatedTimestamp }));
      setIsPwSuccessOpen(true);
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      const msg = error.response?.data?.message || "Failed to update password. Please try again.";
      setPwApiErrorMessage(msg);
      setIsPwErrorOpen(true);
    } finally {
      setIsSavingPassword(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 font-sans pb-32 transition-colors duration-300">
      {/* Hidden File Input for Profile Photo Upload */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleImageChange}
        accept="image/*"
        className="hidden"
      />

      {/* Top Header */}
      <Header currentUser={currentUser} />

      {/* Main Content Area */}
      <main className="mx-auto max-w-4xl p-4 sm:p-8 space-y-6">

        {/* ----------------- VIEW 1: MAIN PROFILE UI ----------------- */}
        {viewState === "main" && (
          <div className="space-y-6">
            
            {/* Header Banner */}
            <div className="rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xs transition-colors duration-300">
              <h1 className="font-poppins text-xl sm:text-2xl font-extrabold text-[#0053CC] dark:text-blue-400">
                Profile
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Manage your personal information and account settings
              </p>
            </div>

            {/* User Profile Card */}
            <div className="rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-xs flex items-center gap-5 transition-colors duration-300">
              <div className="relative shrink-0">
                <img
                  src={profileData.avatar || DEFAULT_AVATAR}
                  alt={profileData.fullName}
                  className="h-20 w-20 rounded-full object-cover border-2 border-slate-200 dark:border-slate-700 shadow-sm"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = DEFAULT_AVATAR;
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute bottom-0 right-0 p-1.5 rounded-full bg-[#0053CC] text-white shadow-md hover:bg-blue-700 transition-colors cursor-pointer"
                  title="Change Photo"
                >
                  <Camera className="h-3.5 w-3.5" />
                </button>
              </div>

              <div>
                <h2 className="font-poppins text-xl font-bold text-slate-900 dark:text-white">
                  {profileData.fullName}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {profileData.campus}
                </p>
                <span
                  className={`inline-block mt-2 px-3 py-0.5 rounded-full font-bold text-[10px] ${
                    profileData.accountStatus === "Active"
                      ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400"
                      : profileData.accountStatus === "Suspended" || profileData.accountStatus === "Locked"
                      ? "bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400"
                      : "bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400"
                  }`}
                >
                  {profileData.accountStatus}
                </span>
              </div>
            </div>

            {/* Personal Information Section with Edit Profile Button */}
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h3 className="font-poppins text-base font-bold text-slate-900 dark:text-white">
                  Personal Information
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setEditForm({
                      ...profileData,
                      phoneNumber: extractPhDigits(profileData.phoneNumber),
                      avatar: profileData.avatar === DEFAULT_AVATAR ? null : profileData.avatar,
                    });
                    setPhoneError(null);
                    setViewState("edit-profile");
                  }}
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#0053CC] dark:text-blue-400 hover:underline cursor-pointer"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                  <span>Edit Profile</span>
                </button>
              </div>

              <div className="rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 shadow-xs divide-y divide-slate-100 dark:divide-slate-800 transition-colors duration-300">
                
                {/* Full Name */}
                <div className="flex items-center gap-4 p-4">
                  <User className="h-5 w-5 text-slate-400 shrink-0" />
                  <div className="flex-1">
                    <p className="text-[11px] text-slate-400 font-medium">Full Name</p>
                    <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">{profileData.fullName}</p>
                  </div>
                </div>

                {/* Email Address */}
                <div className="flex items-center gap-4 p-4">
                  <Mail className="h-5 w-5 text-slate-400 shrink-0" />
                  <div className="flex-1">
                    <p className="text-[11px] text-slate-400 font-medium">Email Address</p>
                    <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">{profileData.email}</p>
                  </div>
                </div>

                {/* ID No */}
                <div className="flex items-center gap-4 p-4">
                  <CreditCard className="h-5 w-5 text-slate-400 shrink-0" />
                  <div className="flex-1">
                    <p className="text-[11px] text-slate-400 font-medium">ID No.</p>
                    <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">{profileData.schoolId}</p>
                  </div>
                </div>

                {/* Phone Number */}
                <div className="flex items-center gap-4 p-4">
                  <Phone className="h-5 w-5 text-slate-400 shrink-0" />
                  <div className="flex-1">
                    <p className="text-[11px] text-slate-400 font-medium">Phone Number</p>
                    <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">{profileData.phoneNumber}</p>
                  </div>
                </div>

                {/* Year Registered */}
                <div className="flex items-center gap-4 p-4">
                  <Calendar className="h-5 w-5 text-slate-400 shrink-0" />
                  <div className="flex-1">
                    <p className="text-[11px] text-slate-400 font-medium">Year Registered</p>
                    <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">{profileData.yearRegistered}</p>
                  </div>
                </div>

                {/* Last Account Update */}
                <div className="flex items-center gap-4 p-4">
                  <Lock className="h-5 w-5 text-slate-400 shrink-0" />
                  <div className="flex-1">
                    <p className="text-[11px] text-slate-400 font-medium">Last Account Update</p>
                    <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">{profileData.lastPasswordUpdate}</p>
                  </div>
                </div>

              </div>
            </div>

            {/* Change Password Card Button */}
            <button
              type="button"
              onClick={() => setViewState("change-password")}
              className="w-full flex items-center justify-between p-5 rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xs hover:bg-slate-50 dark:hover:bg-slate-800 transition-all cursor-pointer group"
            >
              <div className="flex items-center gap-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/50 text-[#0053CC] dark:text-blue-400 shrink-0">
                  <Lock className="h-5 w-5" />
                </div>
                <div className="text-left">
                  <h4 className="font-bold text-slate-900 dark:text-white text-sm group-hover:text-[#0053CC] dark:group-hover:text-blue-400 transition-colors">
                    Change Password
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Update your password for better security
                  </p>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
            </button>

          </div>
        )}

        {/* ----------------- VIEW 2: EDIT PROFILE FORM ----------------- */}
        {viewState === "edit-profile" && (
          <div className="rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xs space-y-6">
            
            {/* Top Navigation / Back Button Header */}
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setEditForm({
                    ...profileData,
                    phoneNumber: extractPhDigits(profileData.phoneNumber),
                    avatar: profileData.avatar === DEFAULT_AVATAR ? null : profileData.avatar,
                  });
                  setPhoneError(null);
                  setViewState("main");
                }}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer shrink-0"
                title="Back to Profile"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div>
                <h2 className="font-poppins text-lg font-bold text-slate-900 dark:text-white">Edit Profile</h2>
                <p className="text-[11px] text-slate-400">Update your account details and profile photo.</p>
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-6">
              
              {/* Profile Photo Upload & Remove Section */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-4 cursor-pointer group"
                  title="Click to upload new photo"
                >
                  <div className="relative shrink-0">
                    <img
                      src={editForm.avatar || DEFAULT_AVATAR}
                      alt={editForm.fullName}
                      className="h-16 w-16 rounded-full object-cover border-2 border-slate-200 dark:border-slate-700 group-hover:border-[#0053CC] transition-colors"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = DEFAULT_AVATAR;
                      }}
                    />
                    <div className="absolute inset-0 bg-black/30 rounded-full flex items-center justify-center opacity-80 group-hover:opacity-100 transition-opacity">
                      <Camera className="h-4 w-4 text-white" />
                    </div>
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-[#0053CC] transition-colors">Profile Photo</h4>
                    <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">
                      JPG, PNG, WebP (Max 5MB). Click to replace photo.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    <Camera className="h-3.5 w-3.5 text-[#0053CC]" />
                    <span>Upload New</span>
                  </button>
                  {editForm.avatar && (
                    <button
                      type="button"
                      onClick={() => setEditForm((prev) => ({ ...prev, avatar: null }))}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/50 dark:bg-rose-950/30 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-100/60 transition-colors cursor-pointer"
                    >
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Input Fields */}
              <div className="space-y-4">
                
                {/* First Name & Last Name Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* First Name */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      First Name <span className="text-[#EF4444]">*</span>
                    </Label>
                    <div className="relative">
                      <Input
                        value={editForm.firstName || ""}
                        onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
                        placeholder="e.g. Juan Miguel"
                        className="h-11 rounded-xl text-xs bg-slate-50 dark:bg-slate-800/50 pr-9"
                        required
                      />
                      <Edit2 className="h-4 w-4 text-slate-400 absolute right-3 top-3.5 pointer-events-none" />
                    </div>
                  </div>

                  {/* Last Name */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Last Name <span className="text-[#EF4444]">*</span>
                    </Label>
                    <div className="relative">
                      <Input
                        value={editForm.lastName || ""}
                        onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
                        placeholder="e.g. Santos"
                        className="h-11 rounded-xl text-xs bg-slate-50 dark:bg-slate-800/50 pr-9"
                        required
                      />
                      <Edit2 className="h-4 w-4 text-slate-400 absolute right-3 top-3.5 pointer-events-none" />
                    </div>
                  </div>
                </div>

                {/* Email Address (Readonly) */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-800 dark:text-slate-200">Email Address</Label>
                  <Input
                    value={editForm.email}
                    disabled
                    className="h-11 rounded-xl text-xs bg-slate-100 dark:bg-slate-800 text-slate-500 cursor-not-allowed"
                  />
                </div>

                {/* Student/Employee ID No */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-800 dark:text-slate-200">Student/Employee ID No</Label>
                  <Input
                    value={editForm.schoolId}
                    disabled
                    className="h-11 rounded-xl text-xs bg-slate-100 dark:bg-slate-800 text-slate-500 cursor-not-allowed"
                  />
                </div>

                {/* Phone Number */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-800 dark:text-slate-200">Phone Number</Label>
                  <div className={`flex items-center rounded-xl border overflow-hidden transition-colors ${
                    phoneError 
                      ? "border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-950/20" 
                      : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 focus-within:border-[#0053CC] focus-within:bg-white dark:focus-within:bg-slate-800"
                  }`}>
                    <span className="flex items-center justify-center px-3.5 py-2.5 text-xs font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/80 border-r border-slate-200 dark:border-slate-700 select-none">
                      +63
                    </span>
                    <Input
                      value={editForm.phoneNumber}
                      onChange={(e) => handlePhoneChange(e.target.value)}
                      maxLength={16}
                      placeholder="9XX XXX XXXX"
                      className="border-0 shadow-none focus-visible:ring-0 text-xs h-11 bg-transparent pr-9"
                    />
                    <Edit2 className="h-4 w-4 text-slate-400 mr-3 pointer-events-none shrink-0" />
                  </div>
                  {phoneError && (
                    <p className="text-[10px] text-red-500 dark:text-red-400 mt-1">
                      {phoneError}
                    </p>
                  )}
                </div>

              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setEditForm({
                      ...profileData,
                      phoneNumber: extractPhDigits(profileData.phoneNumber),
                      avatar: profileData.avatar === DEFAULT_AVATAR ? null : profileData.avatar,
                    });
                    setPhoneError(null);
                    setViewState("main");
                  }}
                  className="h-11 px-6 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSavingProfile}
                  className="h-11 px-6 rounded-xl bg-[#0053CC] hover:bg-[#0042A5] text-white font-semibold text-xs shadow-sm cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {isSavingProfile ? "Saving..." : "Save Changes"}
                </Button>
              </div>

            </form>

          </div>
        )}

        {/* ----------------- VIEW 3: CHANGE PASSWORD FORM ----------------- */}
        {viewState === "change-password" && (
          <div className="rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xs space-y-6">
            
            {/* Top Navigation / Back Button Header */}
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setEditForm({
                    ...profileData,
                    phoneNumber: extractPhDigits(profileData.phoneNumber),
                    avatar: profileData.avatar === DEFAULT_AVATAR ? null : profileData.avatar,
                  });
                  setPhoneError(null);
                  setViewState("main");
                }}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer shrink-0"
                title="Back to Profile"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div>
                <h2 className="font-poppins text-lg font-bold text-slate-900 dark:text-white">Change Password</h2>
                <p className="text-[11px] text-slate-400">Ensure your account is secure by updating your password.</p>
              </div>
            </div>

            <form onSubmit={handleSavePassword} className="space-y-4">
              
              {/* Current Password */}
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Current Password<span className="text-red-500 ml-0.5">*</span>
                </Label>
                <div className="relative">
                  <Input
                    type={showCurrentPw ? "text" : "password"}
                    placeholder="••••••••••••"
                    value={passwordForm.currentPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                    className={`h-11 rounded-xl text-xs pr-10 ${pwErrors.currentPassword ? "border-red-500 bg-red-50/20" : ""}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPw(!showCurrentPw)}
                    className="absolute right-3 top-3.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showCurrentPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {pwErrors.currentPassword && <span className="text-[10px] text-red-500 font-medium">{pwErrors.currentPassword}</span>}
              </div>

              {/* New Password */}
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  New Password<span className="text-red-500 ml-0.5">*</span>
                </Label>
                <div className="relative">
                  <Input
                    type={showNewPw ? "text" : "password"}
                    placeholder="Enter new password"
                    value={passwordForm.newPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                    className={`h-11 rounded-xl text-xs pr-10 ${pwErrors.newPassword ? "border-red-500 bg-red-50/20" : ""}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw(!showNewPw)}
                    className="absolute right-3 top-3.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {pwErrors.newPassword && <span className="text-[10px] text-red-500 font-medium">{pwErrors.newPassword}</span>}
              </div>

              {/* Confirm New Password */}
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Confirm New Password<span className="text-red-500 ml-0.5">*</span>
                </Label>
                <div className="relative">
                  <Input
                    type={showConfirmPw ? "text" : "password"}
                    placeholder="Re-type new password"
                    value={passwordForm.confirmPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                    className={`h-11 rounded-xl text-xs pr-10 ${pwErrors.confirmPassword ? "border-red-500 bg-red-50/20" : ""}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPw(!showConfirmPw)}
                    className="absolute right-3 top-3.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showConfirmPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {pwErrors.confirmPassword && <span className="text-[10px] text-red-500 font-medium">{pwErrors.confirmPassword}</span>}
              </div>

              {/* Password Requirements Box */}
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-1.5 text-xs">
                <p className="font-bold text-slate-800 dark:text-slate-200 text-xs">Password Requirements:</p>
                <div className="space-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                  <p className={`flex items-center gap-1.5 ${pwRequirements.length ? "text-emerald-600 font-semibold" : ""}`}>
                    ✓ Must be at least 8 characters long
                  </p>
                  <p className={`flex items-center gap-1.5 ${pwRequirements.uppercase ? "text-emerald-600 font-semibold" : ""}`}>
                    ✓ Include at least one uppercase letter (A-Z)
                  </p>
                  <p className={`flex items-center gap-1.5 ${pwRequirements.specialOrNumber ? "text-emerald-600 font-semibold" : ""}`}>
                    ✓ Include at least one number (0-9) or special character
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setViewState("main")}
                  className="h-11 px-6 rounded-xl border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSavingPassword}
                  className="h-11 px-6 rounded-xl bg-[#0053CC] hover:bg-[#0042A5] text-white font-semibold text-xs shadow-sm cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {isSavingPassword ? "Updating..." : "Update Password"}
                </Button>
              </div>

            </form>

          </div>
        )}

      </main>

      {/* ----------------- MODAL 1: PROFILE UPDATED SUCCESSFUL ----------------- */}
      {isProfileSuccessOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-900/50 dark:bg-slate-950/80 backdrop-blur-xs p-4">
          <div className="w-full max-w-xs sm:max-w-sm rounded-[28px] bg-white dark:bg-slate-900 p-6 sm:p-8 text-center shadow-2xl border border-slate-100 dark:border-slate-800 animate-in fade-in zoom-in-95">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-500">
              <CheckCircle2 className="h-7 w-7" />
            </div>

            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Profile Updated Successfully</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              The changes have been saved to your account.
            </p>

            <Button
              type="button"
              onClick={() => {
                setIsProfileSuccessOpen(false);
                setViewState("main");
              }}
              className="mt-6 w-full h-11 rounded-xl bg-[#0053CC] hover:bg-[#0042A5] text-white font-semibold text-xs shadow-sm cursor-pointer"
            >
              Done
            </Button>
          </div>
        </div>
      )}

      {/* ----------------- MODAL 2: PASSWORD CHANGED SUCCESSFUL ----------------- */}
      {isPwSuccessOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-900/50 dark:bg-slate-950/80 backdrop-blur-xs p-4">
          <div className="w-full max-w-xs sm:max-w-sm rounded-[28px] bg-white dark:bg-slate-900 p-6 sm:p-8 text-center shadow-2xl border border-slate-100 dark:border-slate-800 animate-in fade-in zoom-in-95">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-500">
              <CheckCircle2 className="h-7 w-7" />
            </div>

            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Password Changed Successfully</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              For security purposes, please use your new password the next time you sign in.
            </p>

            <Button
              type="button"
              onClick={() => {
                setIsPwSuccessOpen(false);
                setViewState("main");
              }}
              className="mt-6 w-full h-11 rounded-xl bg-[#0053CC] hover:bg-[#0042A5] text-white font-semibold text-xs shadow-sm cursor-pointer"
            >
              Done
            </Button>
          </div>
        </div>
      )}

      {/* ----------------- MODAL 3: PASSWORD CHANGE FAILED ----------------- */}
      {isPwErrorOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-900/50 dark:bg-slate-950/80 backdrop-blur-xs p-4">
          <div className="w-full max-w-xs sm:max-w-sm rounded-[28px] bg-white dark:bg-slate-900 p-6 sm:p-8 text-center shadow-2xl border border-slate-100 dark:border-slate-800 animate-in fade-in zoom-in-95">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-red-50 dark:bg-red-950/50 text-red-500">
              <AlertTriangle className="h-7 w-7" />
            </div>

            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Password Change Failed</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {pwApiErrorMessage || "The current password you entered is incorrect. Please check your password and try again."}
            </p>

            <Button
              type="button"
              variant="outline"
              onClick={() => setIsPwErrorOpen(false)}
              className="mt-6 w-full h-11 rounded-xl border-red-300 text-red-600 hover:bg-red-50 font-semibold text-xs shadow-sm cursor-pointer"
            >
              Try Again
            </Button>
          </div>
        </div>
      )}

      {/* Bottom Navigation */}
      <BottomNav />
    </div>
  );
}