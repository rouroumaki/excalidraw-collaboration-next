#!/bin/bash
set -e

# AWS ECR 配置
AWS_REGION="cn-north-1"
AWS_ACCOUNT_ID="018559536544"
ECR_REPOSITORY="excalidraw"
ECR_BASE_URL="${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com.cn"
ECR_IMAGE="${ECR_BASE_URL}/${ECR_REPOSITORY}"

# 镜像标签（默认使用 latest，也可以使用 git commit hash 或版本号）
IMAGE_TAG=${1:-latest}
FULL_IMAGE_NAME="${ECR_IMAGE}:${IMAGE_TAG}"

echo "🚀 Building and pushing Docker image to AWS ECR..."
echo "📦 Repository: ${ECR_IMAGE}"
echo "🏷️  Tag: ${IMAGE_TAG}"
echo ""

# 检查 AWS CLI 是否安装
if ! command -v aws &> /dev/null; then
    echo "❌ AWS CLI 未安装，请先安装 AWS CLI"
    echo "   安装方法: https://aws.amazon.com/cli/"
    exit 1
fi

# 检查 Docker 是否安装
if ! command -v docker &> /dev/null; then
    echo "❌ Docker 未安装，请先安装 Docker"
    exit 1
fi

# 配置 AWS 凭证（如果环境变量未设置，使用默认凭证）
if [ -z "$AWS_ACCESS_KEY_ID" ] || [ -z "$AWS_SECRET_ACCESS_KEY" ]; then
    echo "⚠️  未设置 AWS_ACCESS_KEY_ID 或 AWS_SECRET_ACCESS_KEY 环境变量"
    echo "   将使用 AWS CLI 默认凭证配置"
    echo "   如果未配置，请运行: aws configure"
    echo ""
fi

# 登录到 ECR
echo "🔐 Logging in to AWS ECR..."
aws ecr get-login-password --region ${AWS_REGION} | docker login --username AWS --password-stdin ${ECR_BASE_URL}

if [ $? -ne 0 ]; then
    echo "❌ ECR 登录失败，请检查 AWS 凭证和权限"
    exit 1
fi

echo "✅ ECR 登录成功"
echo ""

# 构建 Docker 镜像（指定平台为 linux/amd64）
echo "🔨 Building Docker image for linux/amd64..."
docker build --platform linux/amd64 -t ${ECR_REPOSITORY}:${IMAGE_TAG} -f Dockerfile .

if [ $? -ne 0 ]; then
    echo "❌ Docker 镜像构建失败"
    exit 1
fi

echo "✅ Docker 镜像构建成功"
echo ""

# 标记镜像
echo "🏷️  Tagging image..."
docker tag ${ECR_REPOSITORY}:${IMAGE_TAG} ${FULL_IMAGE_NAME}

# 推送镜像到 ECR
echo "📤 Pushing image to ECR..."
docker push ${FULL_IMAGE_NAME}

if [ $? -ne 0 ]; then
    echo "❌ 镜像推送失败"
    exit 1
fi

echo ""
echo "✅ 镜像推送成功！"
echo "📦 镜像地址: ${FULL_IMAGE_NAME}"
echo ""
echo "💡 使用方法:"
echo "   docker pull ${FULL_IMAGE_NAME}"
echo "   docker run -p 3002:3000 -p 1234:1234 ${FULL_IMAGE_NAME}"

