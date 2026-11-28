/**
 * Helper giải mã JWT Token có hỗ trợ Unicode UTF-8 (Tiếng Việt)
 */
export interface JwtUserPayload {
    sub?: string;
    name?: string;
    preferred_username?: string;
    given_name?: string;
    family_name?: string;
    email?: string;
    roles?: string[];
    realm_access?: {
        roles?: string[];
    };
    resource_access?: Record<string, { roles?: string[] }>;
    [key: string]: unknown;
}

export const decodeJwtPayload = (token: string): JwtUserPayload | null => {
    try {
        const parts = token.split('.');
        if (parts.length < 2) return null;
        const base64Url = parts[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const binaryStr = atob(base64);
        const bytes = Uint8Array.from(binaryStr, (c) => c.charCodeAt(0));
        return JSON.parse(new TextDecoder('utf-8').decode(bytes));
    } catch (e) {
        console.error('Lỗi giải mã token UTF-8:', e);
        return null;
    }
};

/**
 * Trích xuất họ và tên đúng thứ tự tiếng Việt (family_name + given_name) từ JWT Keycloak.
 */
export const getJwtFullName = (payload: JwtUserPayload | null): string => {
    if (!payload) return '';
    const family = typeof payload.family_name === 'string' ? payload.family_name.trim() : '';
    const given = typeof payload.given_name === 'string' ? payload.given_name.trim() : '';
    if (family && given) {
        return `${family} ${given}`;
    }
    if (typeof payload.name === 'string' && payload.name.trim()) {
        return payload.name.trim();
    }
    return given || family || '';
};
