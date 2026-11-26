import { Validators } from '@angular/forms';

/** Misma política que el backend: 8 caracteres, una mayúscula, un número y un símbolo. */
export const PASSWORD_VALIDATORS = [
  Validators.required,
  Validators.minLength(8),
  Validators.pattern(/^(?=.*\p{Lu})(?=.*\p{Nd})(?=.*[^\p{L}\p{N}\s]).+$/u)
];

export const PASSWORD_HINT = 'Mínimo 8 caracteres, con una mayúscula, un número y un símbolo.';
