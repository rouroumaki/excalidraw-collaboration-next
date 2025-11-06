import NextAuth from 'next-auth';
import { DrizzleAdapter } from '@auth/drizzle-adapter';
import { db } from '@/server/database/db';

const handler = NextAuth({
  adapter: DrizzleAdapter(db),
  providers: [
    // 简化版本：使用 credentials provider
    // 生产环境应该使用 OAuth 或其他认证方式
  ],
  session: {
    strategy: 'jwt',
  },
  pages: {
    signIn: '/',
  },
});

export { handler as GET, handler as POST };

