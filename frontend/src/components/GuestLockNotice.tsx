import { Lock } from "lucide-react";

export function GuestLockNotice({ label, onSignIn }: { label: string; onSignIn: () => void }) {
    return (
        <div
            className="flex items-center justify-between gap-3 rounded-xl border border-[#E4E7EC] bg-[#F7F8FA] px-3 py-2.5"
            style={{ wordSpacing: "normal" }}
        >
            <span className="flex items-center gap-1.5 text-xs text-[#5B6472]">
                <Lock size={12} className="text-[#9CA3AF] shrink-0" />
                Sign in to {label}
            </span>
            <button
                onClick={onSignIn}
                className="text-xs font-semibold text-[#E2542D] transition-colors duration-150 hover:text-[#cc3e1b] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E2542D] rounded"
            >
                Sign in
            </button>
        </div>
    );
}
