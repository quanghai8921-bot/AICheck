const BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

/**
 * Hàm fetch tùy biến tự động đính kèm Token từ sessionStorage
 */
export async function fetchWithAuth(endpoint: string, options: RequestInit = {}): Promise<Response> {
    const token = typeof window !== "undefined" ? sessionStorage.getItem("accessToken") : null;
    const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;

    const headers: Record<string, string> = {
        ...(isFormData ? {} : { "Content-Type": "application/json" }),
        ...((options.headers as Record<string, string>) || {}),
    };

    if (token) {
        headers["Authorization"] = `Bearer ${token}`;
    }

    const response = await fetch(`${BASE_URL}${endpoint}`, {
        ...options,
        headers,
    });

    // Nếu token hết hạn hoặc không có quyền (401), xóa session và chuyển hướng đăng nhập
    if (response.status === 401) {
        if (typeof window !== "undefined") {
            sessionStorage.clear();
            window.location.href = "/pages/auth";
        }
    }

    return response;
}

