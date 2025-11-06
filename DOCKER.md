# Docker 部署指南

本项目已配置 Docker 和 Docker Compose，可以快速启动包含 PostgreSQL 数据库的完整应用。

## 快速开始

### 1. 构建和启动

```bash
# 构建镜像并启动所有服务
docker-compose up -d

# 查看日志
docker-compose logs -f

# 停止服务
docker-compose down
```

### 2. 访问应用

- **Next.js 应用**: http://localhost:3002
- **WebSocket 服务器**: ws://localhost:1234
- **PostgreSQL 数据库**: localhost:5432

### 3. 环境变量配置

创建 `.env.local` 文件（可选，用于覆盖默认配置）：

```env
# PostgreSQL 数据库连接（在 Docker 中，使用服务名 'db' 作为主机名）
DATABASE_URL=postgresql://postgres:postgres@db:5432/excalidraw

# WebSocket 服务器配置
WS_PORT=1234
NEXT_PUBLIC_WS_URL=ws://localhost:1234

# NextAuth 配置（生产环境必须修改）
NEXTAUTH_URL=http://localhost:3002
NEXTAUTH_SECRET=your-secret-key-here-change-in-production

# Node 环境
NODE_ENV=production
```

## Docker Compose 服务说明

### `db` - PostgreSQL 数据库

- **镜像**: `018559536544.dkr.ecr.cn-north-1.amazonaws.com.cn/fuluo/postgres:latest-amd64`
- **端口**: `5432:5432`
- **数据持久化**: `postgres_data` 卷
- **健康检查**: 自动检测数据库就绪状态

### `app` - 应用容器

- **构建**: 使用项目根目录的 `Dockerfile`
- **端口**: 
  - `3002:3000` (Next.js)
  - `1234:1234` (WebSocket)
- **依赖**: 等待数据库健康检查通过后启动
- **功能**:
  - 自动运行数据库迁移
  - 同时运行 Next.js 和 WebSocket 服务器

## 常用命令

```bash
# 重新构建镜像
docker-compose build

# 启动服务（前台运行，查看日志）
docker-compose up

# 启动服务（后台运行）
docker-compose up -d

# 停止服务
docker-compose down

# 停止服务并删除数据卷（⚠️ 会删除数据库数据）
docker-compose down -v

# 查看日志
docker-compose logs -f app
docker-compose logs -f db

# 进入容器
docker-compose exec app sh
docker-compose exec db psql -U postgres -d excalidraw

# 重启服务
docker-compose restart

# 查看服务状态
docker-compose ps
```

## 数据库管理

### 运行数据库迁移

迁移会在容器启动时自动运行。如果需要手动运行：

```bash
# 进入应用容器
docker-compose exec app sh

# 运行迁移
npm run db:migrate

# 或使用 push（开发环境）
npm run db:push
```

### 备份数据库

```bash
# 备份
docker-compose exec db pg_dump -U postgres excalidraw > backup.sql

# 恢复
docker-compose exec -T db psql -U postgres excalidraw < backup.sql
```

## 开发模式

如果需要开发模式，可以修改 `docker-compose.yml` 或创建 `docker-compose.dev.yml`：

```yaml
version: '3.8'

services:
  app:
    build:
      context: .
      dockerfile: Dockerfile
    volumes:
      - .:/app
      - /app/node_modules
      - /app/.next
    command: npm run dev:all
    environment:
      - NODE_ENV=development
```

## 故障排查

### 数据库连接失败

1. 检查数据库容器是否运行：
   ```bash
   docker-compose ps
   ```

2. 检查数据库日志：
   ```bash
   docker-compose logs db
   ```

3. 验证网络连接：
   ```bash
   docker-compose exec app ping db
   ```

### 应用无法启动

1. 查看应用日志：
   ```bash
   docker-compose logs app
   ```

2. 检查环境变量：
   ```bash
   docker-compose exec app env
   ```

3. 验证端口是否被占用：
   ```bash
   lsof -i :3002
   lsof -i :1234
   ```

### 重建容器

如果遇到问题，可以完全重建：

```bash
# 停止并删除容器
docker-compose down

# 删除镜像
docker rmi excalidraw-app

# 重新构建和启动
docker-compose up -d --build
```

## 生产环境注意事项

1. **修改默认密码**: 在 `docker-compose.yml` 中修改 PostgreSQL 密码
2. **设置 NEXTAUTH_SECRET**: 使用强随机密钥
3. **配置 HTTPS**: 使用反向代理（如 Nginx）
4. **数据备份**: 定期备份 `postgres_data` 卷
5. **资源限制**: 在 `docker-compose.yml` 中设置资源限制

## AWS ECR 部署

本项目已配置支持 AWS ECR（Elastic Container Registry）部署。

### ECR 配置信息

- **区域**: `cn-north-1` (中国区域)
- **账户 ID**: `018559536544`
- **应用仓库**: `018559536544.dkr.ecr.cn-north-1.amazonaws.com.cn/excalidraw`
- **PostgreSQL 镜像**: `018559536544.dkr.ecr.cn-north-1.amazonaws.com.cn/fuluo/postgres:latest-amd64`

### 构建和推送镜像到 ECR

#### 1. 配置 AWS 凭证

有两种方式配置 AWS 凭证：

**方式 1: 使用环境变量（推荐）**

```bash
export AWS_ACCESS_KEY_ID="your-access-key-id"
export AWS_SECRET_ACCESS_KEY="your-secret-access-key"
export AWS_DEFAULT_REGION="cn-north-1"
```

**方式 2: 使用 AWS CLI 配置**

```bash
aws configure
# 输入 Access Key ID, Secret Access Key, Region (cn-north-1)
```

或者使用提供的凭证脚本：

```bash
# 复制示例文件
cp scripts/aws-credentials.sh.example scripts/aws-credentials.sh
# 编辑并设置正确的凭证
source scripts/aws-credentials.sh
```

#### 2. 构建并推送镜像

使用提供的脚本自动构建并推送：

```bash
# 使用默认标签 latest
./scripts/build-and-push.sh

# 或指定自定义标签
./scripts/build-and-push.sh v1.0.0
```

脚本会自动：
1. 登录到 AWS ECR
2. 构建 Linux/amd64 平台镜像
3. 标记镜像
4. 推送到 ECR 仓库

#### 3. 手动构建和推送

如果需要手动操作：

```bash
# 登录到 ECR
aws ecr get-login-password --region cn-north-1 | \
  docker login --username AWS --password-stdin \
  018559536544.dkr.ecr.cn-north-1.amazonaws.com.cn

# 构建镜像（指定平台）
docker build --platform linux/amd64 \
  -t excalidraw:latest \
  -f Dockerfile .

# 标记镜像
docker tag excalidraw:latest \
  018559536544.dkr.ecr.cn-north-1.amazonaws.com.cn/excalidraw:latest

# 推送镜像
docker push \
  018559536544.dkr.ecr.cn-north-1.amazonaws.com.cn/excalidraw:latest
```

### 从 ECR 拉取镜像

```bash
# 登录 ECR
aws ecr get-login-password --region cn-north-1 | \
  docker login --username AWS --password-stdin \
  018559536544.dkr.ecr.cn-north-1.amazonaws.com.cn

# 拉取镜像
docker pull \
  018559536544.dkr.ecr.cn-north-1.amazonaws.com.cn/excalidraw:latest

# 运行容器
docker run -d \
  -p 3002:3000 \
  -p 1234:1234 \
  -e DATABASE_URL=postgresql://postgres:postgres@db:5432/excalidraw \
  -e WS_PORT=1234 \
  -e NEXT_PUBLIC_WS_URL=ws://localhost:1234 \
  -e NEXTAUTH_URL=http://localhost:3002 \
  -e NEXTAUTH_SECRET=your-secret-key \
  018559536544.dkr.ecr.cn-north-1.amazonaws.com.cn/excalidraw:latest
```

### 在 ECS 或其他容器服务中使用

镜像已推送到 ECR 后，可以在 AWS ECS、EKS 或其他容器服务中使用：

```yaml
# ECS Task Definition 示例
containerDefinitions:
  - name: excalidraw-app
    image: 018559536544.dkr.ecr.cn-north-1.amazonaws.com.cn/excalidraw:latest
    portMappings:
      - containerPort: 3000
        hostPort: 3000
      - containerPort: 1234
        hostPort: 1234
    environment:
      - name: DATABASE_URL
        value: postgresql://postgres:postgres@db:5432/excalidraw
      - name: WS_PORT
        value: "1234"
      - name: NEXT_PUBLIC_WS_URL
        value: ws://your-domain.com:1234
      - name: NEXTAUTH_URL
        value: https://your-domain.com
      - name: NEXTAUTH_SECRET
        value: your-secret-key
```

### 镜像版本管理

建议使用语义化版本或 Git commit hash 作为标签：

```bash
# 使用版本号
./scripts/build-and-push.sh v1.0.0

# 使用 Git commit hash
./scripts/build-and-push.sh $(git rev-parse --short HEAD)

# 使用日期标签
./scripts/build-and-push.sh $(date +%Y%m%d-%H%M%S)
```

### 故障排查

#### ECR 登录失败

```bash
# 检查 AWS 凭证
aws sts get-caller-identity

# 检查 ECR 权限
aws ecr describe-repositories --region cn-north-1
```

#### 镜像推送失败

1. 确认仓库已创建：
   ```bash
   aws ecr describe-repositories \
     --repository-names excalidraw \
     --region cn-north-1
   ```

2. 如果仓库不存在，创建仓库：
   ```bash
   aws ecr create-repository \
     --repository-name excalidraw \
     --region cn-north-1
   ```

3. 检查 IAM 权限，确保有 `ecr:PushImage` 权限

## 文件说明

- `Dockerfile`: 应用镜像构建配置（多阶段构建，支持 linux/amd64）
- `docker-compose.yml`: 服务编排配置（使用 ECR PostgreSQL 镜像）
- `.dockerignore`: Docker 构建忽略文件
- `scripts/start.sh`: 容器启动脚本
- `scripts/build-and-push.sh`: ECR 构建和推送脚本
- `scripts/aws-credentials.sh.example`: AWS 凭证配置示例

