import { pgTable, text, timestamp } from 'drizzle-orm/pg-core';

/**
 * 房间表
 */
export const rooms = pgTable('rooms', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  ownerId: text('owner_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * 用户表
 */
export const users = pgTable('users', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').unique(), // 改为可选，因为第三方引用可能没有email
  image: text('image'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Yjs 文档持久化表
 */
export const yjsDocuments = pgTable('yjs_documents', {
  roomId: text('room_id').primaryKey(),
  document: text('document').notNull(), // Base64 编码的 Yjs 文档状态
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

