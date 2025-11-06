import { db } from '../database/db';
import { users } from '../database/schema';
import { eq } from 'drizzle-orm';

/**
 * 确保用户存在，如果不存在则创建，如果存在但名称不同则更新
 * @param userId 用户ID
 * @param userName 用户名称
 * @returns 用户记录
 */
export async function ensureUser(userId: string, userName: string) {
  try {
    // 检查用户是否存在
    const existingUser = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (existingUser.length > 0) {
      // 用户存在，检查名称是否需要更新
      if (existingUser[0].name !== userName) {
        // 更新用户名称
        const updatedUser = await db
          .update(users)
          .set({ name: userName })
          .where(eq(users.id, userId))
          .returning();
        
        console.log(`Updated user ${userId} name to ${userName}`);
        return updatedUser[0];
      }
      return existingUser[0];
    } else {
      // 用户不存在，创建新用户
      const newUser = await db
        .insert(users)
        .values({
          id: userId,
          name: userName,
          email: null, // email 可选，第三方引用可能没有
        })
        .returning();
      
      console.log(`Created new user ${userId} with name ${userName}`);
      return newUser[0];
    }
  } catch (error) {
    console.error(`Error ensuring user ${userId}:`, error);
    throw error;
  }
}

