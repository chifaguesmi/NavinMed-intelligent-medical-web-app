export function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

export function validatePhoneNumber(phone: string): boolean {
  const phoneRegex = /^\+?[\d\s\-()]{10,}$/;
  return phoneRegex.test(phone);
}

export function validateAge(age: string | number): boolean {
  const numAge = typeof age === 'string' ? parseInt(age, 10) : age;
  return !isNaN(numAge) && numAge > 0 && numAge < 150;
}

export function validateRequired(value: string | undefined | null): boolean {
  return !!value && value.trim().length > 0;
}

export function validateMinLength(value: string, minLength: number): boolean {
  return value.length >= minLength;
}

export function validateMaxLength(value: string, maxLength: number): boolean {
  return value.length <= maxLength;
}
