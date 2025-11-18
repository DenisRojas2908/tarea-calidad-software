import { describe, it } from 'node:test';
import { AuthService } from './auth.service';

describe('AuthService TDD', () => {
    const service = new AuthService() as any;

    it('Debe rechazar contraseñas menores a 8 caracteres', () => {
        const resultado = service.validarPasswordSeguro('12345');
        expect(resultado).toBe(false);
    });

    it('Debe aceptar contraseñas fuertes', () => {
        const resultado = service.validarPasswordSeguro('PasswordSeguro123');
        expect(resultado).toBe(true);
    });
});