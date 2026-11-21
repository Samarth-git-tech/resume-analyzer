import { z } from 'zod';

export const registerSchema = z
  .object({
    name: z.string().min(2, 'Name must be at least 2 characters'),
    email: z
      .string()
      .email('Invalid email address')
      .transform((val) => val.toLowerCase().trim()),
    password: z.string().min(8, 'Password must be at least 8 characters long'),
    role: z.enum(['candidate', 'company'], {
      errorMap: () => ({ message: 'Public registration allows only candidate or company role' }),
    }),
    companyName: z.string().optional(),
  })
  .refine(
    (data) => {
      if (data.role === 'company') {
        return !!data.companyName && data.companyName.trim().length >= 2;
      }
      return true;
    },
    {
      message: 'Company name is required for company accounts and must be at least 2 characters',
      path: ['companyName'],
    }
  );

export const loginSchema = z.object({
  email: z
    .string()
    .email('Invalid email address')
    .transform((val) => val.toLowerCase().trim()),
  password: z.string().min(8, 'Password must be at least 8 characters long'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

