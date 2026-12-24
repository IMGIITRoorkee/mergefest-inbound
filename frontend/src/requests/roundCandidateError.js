function messages(errors, field) {
  if (typeof errors === "string") {
    return [field ? `${field}: ${errors}` : errors];
  }
  if (Array.isArray(errors)) {
    return errors.flatMap((entry) => messages(entry, field));
  }
  if (errors && typeof errors === "object") {
    return Object.entries(errors).flatMap(([key, value]) => {
      const label = key === "detail" || key === "non_field_errors" ? undefined : key;
      return messages(value, label);
    });
  }
  return [];
}

export default function roundCandidateError(error, fallback) {
  const data = error.response?.data;
  if (data && typeof data === "object") {
    return messages(data).join(" ") || fallback;
  }
  return fallback;
}
