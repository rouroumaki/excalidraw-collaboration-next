# 脚本说明

## build-and-push.sh

构建 Docker 镜像并推送到 AWS ECR。

### 使用方法

```bash
# 1. 设置 AWS 凭证（二选一）
# 方式 1: 使用凭证脚本
source scripts/aws-credentials.sh

# 方式 2: 使用环境变量
export AWS_ACCESS_KEY_ID="your-key"
export AWS_SECRET_ACCESS_KEY="your-secret"
export AWS_DEFAULT_REGION="cn-north-1"

# 2. 构建并推送（使用默认标签 latest）
./scripts/build-and-push.sh

# 3. 或指定自定义标签
./scripts/build-and-push.sh v1.0.0
```

### 功能

- 自动登录 AWS ECR
- 构建 Linux/amd64 平台镜像
- 自动标记和推送镜像
- 错误检查和提示

## aws-credentials.sh

AWS ECR 凭证配置脚本。

### 使用方法

```bash
source scripts/aws-credentials.sh
```

### 注意

此文件包含敏感信息，请勿提交到版本控制系统。`.gitignore` 已配置忽略此文件。

## start.sh

容器启动脚本，在容器内部使用。

### 功能

- 等待数据库就绪
- 运行数据库迁移
- 启动 WebSocket 服务器
- 启动 Next.js 应用

